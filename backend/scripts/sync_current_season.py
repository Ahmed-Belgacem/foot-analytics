"""Sync the real current Premier League season (fixtures + results) from the
official PL feed (pulselive) into the matches table.

This is the source of truth for the *current* season's schedule and results:
the historical ETL (football-data.co.uk) stops before it, and The Odds API only
adds odds for upcoming games. Every fixture of the season is created on its
real date, scores/final status are stored for finished games, matchday comes
from the gameweek, and stale placeholder fixtures from the same season (not in
the official schedule) are pruned.

Idempotent: re-running updates scores/status in place and never duplicates.

Usage:
    python scripts/sync_current_season.py
"""

import sys
import re
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session
from sqlalchemy import select

from app.db.session import SessionLocal
from app.models.models import Match, MatchStatus, Team, Odds, Prediction, Lineup
from app.services import pl_feed


def season_for_label(label: str) -> str:
    """'English Premier League Season 2026/2027' -> '2026-27'."""
    m = re.search(r"(\d{4})/(\d{4})", label or "")
    if not m:
        raise ValueError(f"cannot parse season from compSeason label: {label!r}")
    return f"{m.group(1)}-{m.group(2)[2:]}"


def _status_of(fixture: dict) -> MatchStatus:
    s = fixture.get("status")
    code = s.get("str") if isinstance(s, dict) else s
    if code == "C":
        return MatchStatus.FINISHED
    if code == "L":
        return MatchStatus.LIVE
    return MatchStatus.SCHEDULED


def _score(fixture: dict, idx: int):
    teams = fixture.get("teams") or []
    if idx >= len(teams):
        return None
    v = teams[idx].get("score")
    return int(v) if v is not None else None


def sync() -> dict:
    cs = pl_feed.current_comp_season()
    season = season_for_label(cs["label"])
    fixtures = pl_feed.list_fixtures(cs["id"])

    session = SessionLocal()
    try:
        teams = {t.name: t for t in session.query(Team).all()}

        def get_team(name: str) -> Team:
            t = teams.get(name)
            if t is None:
                t = Team(name=name)
                session.add(t)
                session.flush()
                teams[name] = t
            return t

        seen_ids: set[int] = set()
        upserted = finished = 0

        for fx in fixtures:
            home_name, away_name = pl_feed.fixture_teams(fx)
            if not home_name or not away_name:
                continue
            home, away = get_team(home_name), get_team(away_name)
            match_date = pl_feed.fixture_date(fx)

            match = session.execute(
                select(Match).where(
                    Match.season == season,
                    Match.home_team_id == home.id,
                    Match.away_team_id == away.id,
                )
            ).scalar_one_or_none()
            if match is None:
                match = session.execute(
                    select(Match).where(
                        Match.date == match_date,
                        Match.home_team_id == home.id,
                        Match.away_team_id == away.id,
                    )
                ).scalar_one_or_none()
            if match is None:
                match = Match(season=season, home_team_id=home.id, away_team_id=away.id)
                session.add(match)

            match.date = match_date
            gw = fx.get("gameweek")
            match.matchday = int(gw) if isinstance(gw, (int, float)) else None
            millis = (fx.get("kickoff") or {}).get("millis")
            match.time = (
                datetime.fromtimestamp(millis / 1000, tz=timezone.utc).strftime("%H:%M")
                if millis
                else None
            )

            status = _status_of(fx)
            match.status = status
            if status == MatchStatus.FINISHED:
                match.home_goals = _score(fx, 0)
                match.away_goals = _score(fx, 1)
                finished += 1
            else:
                match.home_goals = None
                match.away_goals = None

            session.flush()
            seen_ids.add(match.id)
            upserted += 1
            if upserted % 100 == 0:
                session.commit()

        session.commit()

        # prune any non-official fixtures for this season (e.g. Odds-API placeholders)
        stale = (
            session.query(Match)
            .filter(Match.season == season, ~Match.id.in_(seen_ids if seen_ids else {0}))
            .all()
        )
        stale_ids = [m.id for m in stale]
        if stale_ids:
            session.query(Odds).filter(Odds.match_id.in_(stale_ids)).delete(synchronize_session=False)
            session.query(Prediction).filter(Prediction.match_id.in_(stale_ids)).delete(synchronize_session=False)
            session.query(Lineup).filter(Lineup.match_id.in_(stale_ids)).delete(synchronize_session=False)
            for m in stale:
                session.delete(m)
            session.commit()

        return {
            "season": season,
            "fixtures": upserted,
            "finished": finished,
            "pruned": len(stale_ids),
        }
    finally:
        session.close()


if __name__ == "__main__":
    import json

    print(json.dumps(sync()))