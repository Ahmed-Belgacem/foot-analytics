"""Model prediction service — produces 1X2 probabilities for a match by
fitting the Poisson model on all data strictly before the match date.

Caching:
- fitted models are cached by training cutoff so matches sharing a date
  (e.g. a full matchday) reuse one fit
- full analysis responses are cached per match_id with a short TTL, so the
  match page never recomputes stats + prediction on repeat visits
- scheduled matches prefer the stored Prediction row (precompute_predictions)
  to avoid any on-demand fit
"""

import os
import sys
import time

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches_cached
from ml.poisson_model import PoissonModel

_ANALYSIS_CACHE: dict[int, tuple[float, dict]] = {}
_ANALYSIS_TTL = 900.0  # seconds
_FIT_CACHE: dict[tuple, tuple] = {}


def _all_before(df: pd.DataFrame, up_to: pd.Timestamp) -> pd.DataFrame:
    return df[df["date"] < up_to]


def _fit_model(up_to: pd.Timestamp, all_df: pd.DataFrame) -> "PoissonModel":
    # Any cutoff after the latest finished match trains on the same data, so cap
    # it: every future fixture can share one fit instead of refitting per date.
    if len(all_df):
        cap = all_df["date"].max() + pd.Timedelta(days=1)
        if up_to > cap:
            up_to = cap

    key = (id(all_df), int(up_to.value))
    hit = _FIT_CACHE.get(key)
    if hit is not None and hit[1] is all_df:
        return hit[0]

    train = _all_before(all_df, up_to)
    # time-decay weights matching the validated backtest config (decay=400d)
    age_days = (up_to - train["date"]).dt.days.clip(lower=0)
    weights = np.exp(-age_days / 400.0)

    model = PoissonModel(reg=0.5)
    model.fit(train, weights=weights)
    _FIT_CACHE[key] = (model, all_df)
    return model


def predict_match(home_team: str, away_team: str, match_date, all_df: pd.DataFrame | None = None) -> dict:
    import math

    up_to = pd.Timestamp(match_date)
    if all_df is None:
        all_df = load_matches_cached()
    train = _all_before(all_df, up_to)

    model = _fit_model(up_to, all_df)
    probs = model.predict_proba(home_team, away_team)
    probs["model_fit_span"] = f"{train['season'].min() if len(train) else 'n/a'} - {train['season'].max() if len(train) else 'n/a'}"

    # Confidence: distance from the uniform distribution (1 - normalized entropy)
    p = [probs["home_win"], probs["draw"], probs["away_win"]]
    entropy = -sum(x * math.log2(x) for x in p if x > 0)
    max_entropy = math.log2(3)
    probs["confidence"] = int(round((1 - entropy / max_entropy) * 100))

    return probs


def _prediction_from_stored(pred) -> dict:
    return {
        "home_win": pred.home_win_prob,
        "draw": pred.draw_prob,
        "away_win": pred.away_win_prob,
        "over_2_5": pred.over_2_5_prob,
        "under_2_5": pred.under_2_5_prob,
        "expected_home_goals": pred.expected_home_goals,
        "expected_away_goals": pred.expected_away_goals,
        "confidence": pred.confidence_score,
        "model_fit_span": None,
    }


def analyze_match(match_id: int, db) -> dict:
    """Full analysis: model prediction + team stats for one match."""
    from app.models.models import Match, Prediction

    now = time.monotonic()
    hit = _ANALYSIS_CACHE.get(match_id)
    if hit is not None and now - hit[0] < _ANALYSIS_TTL:
        return hit[1]

    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise ValueError(f"Match {match_id} not found")

    probs = None
    if match.home_team and match.away_team:
        stored = db.query(Prediction).filter(Prediction.match_id == match_id).first()
        if stored is not None:
            probs = _prediction_from_stored(stored)
        else:
            probs = predict_match(match.home_team.name, match.away_team.name, match.date)

    from app.services.stats import compute_match_analysis
    result = compute_match_analysis(match_id, db, prediction=probs)

    from app.models.models import Lineup
    teams = {"home": match.home_team, "away": match.away_team}
    lineups = {}
    for side, team in teams.items():
        entry = (
            db.query(Lineup)
            .filter(Lineup.match_id == match_id, Lineup.team_id == team.id)
            .order_by(Lineup.timestamp.desc())
            .first()
        )
        if entry is None:
            lineups[side] = None
            continue
        players = entry.players or {}
        lineups[side] = {
            "team_id": team.id,
            "team_name": team.name,
            "formation": entry.formation,
            "lineup": players.get("lineup") if isinstance(players, dict) else players,
            "substitutes": players.get("substitutes") if isinstance(players, dict) else [],
            "updated_at": entry.timestamp.isoformat() if entry.timestamp else None,
        }
    result["lineups"] = lineups

    from app.models.models import Injury
    injuries = {"home": [], "away": []}
    updated_at = None
    for side, team in teams.items():
        rows = (
            db.query(Injury)
            .filter(Injury.team_id == team.id)
            .order_by(Injury.duration_days.desc().nulls_last())
            .all()
        )
        injuries[side] = [
            {
                "player_name": r.player_name,
                "position": r.position,
                "age": r.age,
                "injury": r.injury,
                "since": r.since.isoformat() if r.since else None,
                "expected_return": r.expected_return,
                "duration_days": r.duration_days,
            }
            for r in rows
        ]
        if rows:
            latest = max(r.updated_at for r in rows)
            if updated_at is None or latest > updated_at:
                updated_at = latest
    result["injuries"] = {
        "home": injuries["home"],
        "away": injuries["away"],
        "source": "transfermarkt",
        "updated_at": updated_at.isoformat() if updated_at else None,
    }

    _ANALYSIS_CACHE[match_id] = (now, result)
    return result