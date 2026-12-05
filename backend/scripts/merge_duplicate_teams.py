"""Merge duplicate team rows created by API-name drift.

The current-season sync used full API names ('Hull City', 'Coventry City') while
the historical ETL stores compact names ('Hull', 'Coventry'), splitting each club
into two identities. This reassigns every FK to the canonical row and deletes the
duplicate. Safe to run repeatedly.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from app.db.session import SessionLocal
from app.models.models import Lineup, Injury, Match, MatchStats, Team

PAIRS = [
    ("Hull City", "Hull"),
    ("Coventry City", "Coventry"),
]


def merge(dup_name: str, canon_name: str, db) -> tuple[int, str]:
    dup = db.query(Team).filter(Team.name == dup_name).first()
    canon = db.query(Team).filter(Team.name == canon_name).first()

    if dup is None:
        return 0, f"{dup_name}: no duplicate row"

    if canon is None:
        dup.name = canon_name
        db.commit()
        return 0, f"{dup_name}: renamed to {canon_name} (no canonical row existed)"

    if canon.short_name is None and dup.short_name is not None:
        canon.short_name = dup.short_name
    if canon.elo_rating is None and dup.elo_rating is not None:
        canon.elo_rating = dup.elo_rating

    home = db.query(Match).filter(Match.home_team_id == dup.id).update(
        {Match.home_team_id: canon.id}, synchronize_session=False
    )
    away = db.query(Match).filter(Match.away_team_id == dup.id).update(
        {Match.away_team_id: canon.id}, synchronize_session=False
    )
    stats = db.query(MatchStats).filter(MatchStats.team_id == dup.id).update(
        {MatchStats.team_id: canon.id}, synchronize_session=False
    )
    lineups = db.query(Lineup).filter(Lineup.team_id == dup.id).update(
        {Lineup.team_id: canon.id}, synchronize_session=False
    )
    injuries = db.query(Injury).filter(Injury.team_id == dup.id).update(
        {Injury.team_id: canon.id}, synchronize_session=False
    )

    db.delete(dup)
    db.commit()
    moved = home + away + stats + lineups + injuries
    return moved, (
        f"{dup_name} -> {canon_name}: moved {home} home + {away} away matches, "
        f"{stats} stats, {lineups} lineups, {injuries} injuries"
    )


def main() -> None:
    db = SessionLocal()
    try:
        for dup_name, canon_name in PAIRS:
            moved, msg = merge(dup_name, canon_name, db)
            print(msg)
    finally:
        db.close()


if __name__ == "__main__":
    main()
