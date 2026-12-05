"""Team-level stats for a match detail view (form, win rate, goals).
Derives everything from our loaded results — no external source needed.
"""

import os
import sys

import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches_cached


def _team_form(team: str, up_to: pd.Timestamp, df: pd.DataFrame, n: int) -> dict:
    """Return form summary for `team` in the `n` matches before `up_to`."""
    prior = df[(df["date"] < up_to) & ((df["home_team"] == team) | (df["away_team"] == team))]
    prior = prior.sort_values("date").tail(n)

    results = []
    points = 0
    gf_total = 0
    ga_total = 0
    for _, r in prior.iterrows():
        if r["home_team"] == team:
            outcome = "W" if r["home_goals"] > r["away_goals"] else ("D" if r["home_goals"] == r["away_goals"] else "L")
            gf, ga = r["home_goals"], r["away_goals"]
        else:
            outcome = "W" if r["away_goals"] > r["home_goals"] else ("D" if r["away_goals"] == r["home_goals"] else "L")
            gf, ga = r["away_goals"], r["home_goals"]
        results.append(outcome)
        points += {"W": 3, "D": 1, "L": 0}[outcome]
        gf_total += gf
        ga_total += ga

    return {
        "played": len(prior),
        "results": results,
        "points": points,
        "wins": results.count("W"),
        "draws": results.count("D"),
        "losses": results.count("L"),
        "goals_for": gf_total,
        "goals_against": ga_total,
        "points_per_game": round(points / len(prior), 2) if len(prior) else 0.0,
    }


def _win_rate(team: str, df: pd.DataFrame, venue: str = "all", up_to: pd.Timestamp | None = None) -> dict:
    mask = (df["home_team"] == team) | (df["away_team"] == team)
    if up_to is not None:
        mask &= df["date"] < up_to
    if venue == "home":
        mask &= df["home_team"] == team
    elif venue == "away":
        mask &= df["away_team"] == team
    sub = df[mask]
    n = len(sub)
    if n == 0:
        return {"played": 0, "win_rate": 0.0, "draw_rate": 0.0, "loss_rate": 0.0}
    wins = draws = 0
    for _, r in sub.iterrows():
        home = r["home_team"] == team
        gf = r["home_goals"] if home else r["away_goals"]
        ga = r["away_goals"] if home else r["home_goals"]
        if gf > ga:
            wins += 1
        elif gf == ga:
            draws += 1
    return {
        "played": n,
        "win_rate": round(wins / n, 3),
        "draw_rate": round(draws / n, 3),
        "loss_rate": round((n - wins - draws) / n, 3),
    }


def _goals_average(team: str, df: pd.DataFrame, n_last: int | None = None, up_to: pd.Timestamp | None = None) -> dict:
    mask = (df["home_team"] == team) | (df["away_team"] == team)
    if up_to is not None:
        mask &= df["date"] < up_to
    sub = df[mask].sort_values("date")
    if n_last:
        sub = sub.tail(n_last)
    n = len(sub)
    if n == 0:
        return {"played": 0, "for_per_game": 0.0, "against_per_game": 0.0}
    gf = ga = 0
    for _, r in sub.iterrows():
        home = r["home_team"] == team
        gf += r["home_goals"] if home else r["away_goals"]
        ga += r["away_goals"] if home else r["home_goals"]
    return {
        "played": n,
        "for_per_game": round(gf / n, 2),
        "against_per_game": round(ga / n, 2),
    }


def team_stats_for_match(team: str, up_to: pd.Timestamp, df: pd.DataFrame) -> dict:
    """All team-level stats for a match. Excludes the match itself via date < up_to.

    `df` is expected to be the current season's matches only (see
    compute_match_analysis), so form/goals are always "this season to date".
    """
    return {
        "form5": _team_form(team, up_to, df, 5),
        "form10": _team_form(team, up_to, df, 10),
        "win_rate": _win_rate(team, df, up_to=up_to),
        "win_rate_home": _win_rate(team, df, "home", up_to),
        "win_rate_away": _win_rate(team, df, "away", up_to),
        "goals_overall": _goals_average(team, df, up_to=up_to),
        "goals_recent10": _goals_average(team, df, 10, up_to),
        "goals_recent5": _goals_average(team, df, 5, up_to),
        "scope": "current season",
    }


def _played_this_season(team: str, df: pd.DataFrame, up_to: pd.Timestamp) -> int:
    mask = (df["date"] < up_to) & ((df["home_team"] == team) | (df["away_team"] == team))
    return int(mask.sum())


def compute_match_analysis(match_id: int, db, prediction: dict | None = None) -> dict:
    """Compute the analysis payload for a given match.

    db: SQLAlchemy session. prediction: dict with model probs (optional).
    """
    from app.models.models import Match

    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise ValueError(f"Match {match_id} not found")

    home_team = match.home_team.name if match.home_team else None
    away_team = match.away_team.name if match.away_team else None

    # Team stats (form, win rate, goals) derive from the match's own season
    # only — form must not roll over matches from previous seasons.
    df = load_matches_cached(seasons=[match.season])
    up_to = pd.Timestamp(match.date)

    payload = {
        "match_id": match_id,
        "season": match.season,
        "date": str(match.date),
        "status": match.status.value if match.status else None,
        "home_team": home_team,
        "away_team": away_team,
        "home_goals": match.home_goals,
        "away_goals": match.away_goals,
    }

    if home_team:
        payload["home_stats"] = team_stats_for_match(home_team, up_to, df)
        payload["home_season_played"] = _played_this_season(home_team, df, up_to)
    if away_team:
        payload["away_stats"] = team_stats_for_match(away_team, up_to, df)
        payload["away_season_played"] = _played_this_season(away_team, df, up_to)

    if prediction:
        payload["prediction"] = prediction

    return payload