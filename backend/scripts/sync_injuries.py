"""Fetch current injury lists for every Premier League club from Transfermarkt
and replace the `injuries` table.

Idempotent: club rows are deleted and re-inserted each run. Individual club
failures are logged but do not stop the sync (a stale row from a previous run
is kept on failure). Transfermarkt rate-limits aggressively, so clubs are
fetched sequentially with a pause between them.

Usage:
    python scripts/sync_injuries.py
"""

import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.models import Team, Injury
from app.services.tm_feed import TEAM_TO_TM, fetch_team_injuries


def sync(pause: float = 8.0) -> dict:
    session = SessionLocal()
    try:
        teams = {t.name: t for t in session.query(Team).all()}
        total = failures = 0
        fetched_at = datetime.now()
        for db_name, club_id in TEAM_TO_TM.items():
            team = teams.get(db_name)
            if team is None:
                continue
            try:
                rows = fetch_team_injuries(db_name, club_id)
            except RuntimeError:
                failures += 1
                continue
            session.query(Injury).filter(Injury.team_id == team.id).delete()
            for row in rows:
                session.add(Injury(team_id=team.id, updated_at=fetched_at, **row))
            total += len(rows)
            session.commit()
            time.sleep(pause)
        return {"teams": len(TEAM_TO_TM), "injuries": total, "failures": failures}
    finally:
        session.close()


if __name__ == "__main__":
    print(sync())