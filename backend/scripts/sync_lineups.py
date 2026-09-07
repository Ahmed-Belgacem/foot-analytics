"""Fetch confirmed team lineups for upcoming matches from the Premier League
feed (pulselive) and upsert them into the `lineups` table.

Lineups are announced ~1h before kickoff and are refreshed each sync; until
then no rows are stored. Idempotent: re-running replaces a match's lineups.

Usage:
    python scripts/sync_lineups.py
    python scripts/sync_lineups.py --days 10
"""

import sys
import argparse
from datetime import date, datetime, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.models import Match, Lineup
from app.services.pl_feed import (
    current_comp_season,
    list_fixtures,
    get_fixture,
    parse_team_lists,
    fixture_date,
    fixture_teams,
)


def _upsert_lineup(session: Session, match_id: int, team_id: int, entry: dict):
    session.query(Lineup).filter(
        Lineup.match_id == match_id, Lineup.team_id == team_id
    ).delete()
    session.add(
        Lineup(
            match_id=match_id,
            team_id=team_id,
            formation=entry["formation"],
            players={"lineup": entry["lineup"], "substitutes": entry["substitutes"]},
            timestamp=datetime.now(),
        )
    )


def sync(days: int = 10) -> dict:
    lo = date.today() - timedelta(days=1)
    hi = date.today() + timedelta(days=days)

    session = SessionLocal()
    try:
        cs = current_comp_season()
        fixtures = list_fixtures(cs["id"])

        candidate = session.query(Match).filter(
            Match.date >= lo, Match.date <= hi
        ).all()
        by_key = {}
        for f in fixtures:
            home, away = fixture_teams(f)
            by_key.setdefault((fixture_date(f), home, away), []).append(f)

        stored = checked = 0
        for m in candidate:
            if m.date is None or m.date > hi or m.date > date.today() + timedelta(days=2):
                continue
            fixtures_for = by_key.get((m.date, m.home_team.name, m.away_team.name)) or []
            if not fixtures_for:
                continue
            for f in fixtures_for:
                detail = get_fixture(f["id"])
                checked += 1
                side = parse_team_lists(detail)
                for is_home, entry in (("home", side["home"]), ("away", side["away"])):
                    if entry is None:
                        continue
                    tid = m.home_team_id if is_home == "home" else m.away_team_id
                    _upsert_lineup(session, m.id, tid, entry)
                    stored += 1
        session.commit()
        return {"fixtures_scanned": len(fixtures), "matches_checked": checked, "lineups_stored": stored}
    finally:
        session.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--days", type=int, default=10)
    args = parser.parse_args()
    print(sync(days=args.days))