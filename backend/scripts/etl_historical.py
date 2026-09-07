"""
ETL pipeline: loads EPL historical results + bookmaker odds from the
`premier-league-data` package (a GitHub mirror of football-data.co.uk data)
into PostgreSQL.

Data source: https://github.com/AnishKhetani/premier-league-data
(which mirrors https://www.football-data.co.uk/)
"""

import os
import sys
from datetime import datetime
from pathlib import Path

import pandas as pd
import premier_league_data as pl

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import SessionLocal
from app.models.models import Team, Match, Odds, MatchStatus


# Load every season available in the data package (1993-94 .. latest finished).
SEASONS = None  # derived from the dataset in main()

# Bookmakers to persist closing 1X2 / O/U 2.5 odds for.
BOOKMAKERS = ["pinnacle", "bet365", "market_max", "market_avg"]


def normalize_team_name(name: str) -> str:
    return str(name).strip().title()


def upsert_teams(df: pd.DataFrame, session) -> dict:
    """Ensure all teams exist in DB. Returns name->Team map."""
    names = set()
    names.update(df["home_team"].map(normalize_team_name))
    names.update(df["away_team"].map(normalize_team_name))

    existing = {t.name: t for t in session.query(Team).all()}
    for name in sorted(names):
        if name not in existing:
            team = Team(name=name)
            session.add(team)
            existing[name] = team
    session.flush()
    return existing


def process_season(df_results: pd.DataFrame, df_odds: pd.DataFrame, season: str, session) -> int:
    """Load one season's matches + closing odds into the DB. Returns match count."""
    df = df_results.merge(df_odds, on="match_id", how="left", suffixes=("", "_odds"))
    df["home_team_n"] = df["home_team"].map(normalize_team_name)
    df["away_team_n"] = df["away_team"].map(normalize_team_name)

    team_map = upsert_teams(df, session)

    # Pre-fetch existing matches for idempotency keyed by (date, home_id, away_id)
    existing = set()
    for m in session.query(Match).filter(Match.season == season).all():
        existing.add((m.date, m.home_team_id, m.away_team_id))

    count = 0
    for _, row in df.iterrows():
        home = team_map[row["home_team_n"]]
        away = team_map[row["away_team_n"]]
        match_date = row["date"].date() if hasattr(row["date"], "date") else pd.to_datetime(row["date"]).date()
        key = (match_date, home.id, away.id)
        if key in existing:
            continue

        home_goals = int(row["fthg"]) if pd.notna(row["fthg"]) else None
        away_goals = int(row["ftag"]) if pd.notna(row["ftag"]) else None

        match = Match(
            season=season,
            date=match_date,
            home_team_id=home.id,
            away_team_id=away.id,
            home_goals=home_goals,
            away_goals=away_goals,
            status=MatchStatus.FINISHED if home_goals is not None else MatchStatus.SCHEDULED,
        )
        session.add(match)
        session.flush()

        # Closing odds per bookmaker
        for bm in BOOKMAKERS:
            home_odds = _safe_float(row.get(f"{bm}_1x2_home_close"))
            draw_odds = _safe_float(row.get(f"{bm}_1x2_draw_close"))
            away_odds = _safe_float(row.get(f"{bm}_1x2_away_close"))
            over_odds = _safe_float(row.get(f"{bm}_over25_close"))
            under_odds = _safe_float(row.get(f"{bm}_under25_close"))

            if home_odds is None and draw_odds is None and over_odds is None:
                continue

            session.add(
                Odds(
                    match_id=match.id,
                    bookmaker=bm,
                    home_win=home_odds,
                    draw=draw_odds,
                    away_win=away_odds,
                    over_2_5=over_odds,
                    under_2_5=under_odds,
                    timestamp=datetime.now(),
                )
            )

        existing.add(key)
        count += 1

        if count % 50 == 0:
            session.commit()

    session.commit()
    _backfill_matchdays(session, season)
    return count


def _backfill_matchdays(session, season: str) -> None:
    """Assign matchday = 1..N ordered by date (source data has no week column)."""
    matches = (
        session.query(Match)
        .filter(Match.season == season)
        .order_by(Match.date.asc(), Match.id.asc())
        .all()
    )
    for matchday, m in enumerate(matches, start=1):
        m.matchday = matchday
    session.commit()


def _safe_float(v):
    try:
        f = float(v)
        return f if pd.notna(f) else None
    except (TypeError, ValueError):
        return None


def main():
    session = SessionLocal()
    try:
        results = pl.load_results()
        results_with_odds = pl.load_results_with_odds()
        seasons = SEASONS or sorted(results["season"].unique().tolist())
        print(f"Loading {len(seasons)} seasons ({results['season'].nunique()} total): {seasons[0]}..{seasons[-1]}")
        for season in seasons:
            print(f"Processing {season}...")
            r = results[results["season"] == season]
            o = results_with_odds[results_with_odds["season"] == season]
            n = process_season(r, o, season, session)
            print(f"  loaded {n} new matches for {season}")
    finally:
        session.close()


if __name__ == "__main__":
    main()