"""Fetch upcoming EPL fixtures + h2h/totals odds from The Odds API and
upsert them (scheduled matches + closing/snapshot odds per bookmaker).

Idempotent: repeated runs update existing fixtures instead of duplicating.
"""

import sys
import urllib.request
import urllib.parse
import json
from datetime import datetime, timedelta, date as dateclass
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session
from sqlalchemy import select

from app.core.config import settings
from app.core.team_map import resolve_db_name
from app.db.session import SessionLocal
from app.models.models import Match, MatchStatus, Team, Odds

SPORT = "soccer_epl"
REGIONS = "uk,eu,us"
MARKETS = "h2h,totals"
API_URL = "https://api.the-odds-api.com/v4/sports/{sport}/odds/"
TIMEOUT = 60
O2_5_LINE = 2.5


def season_for(d: dateclass) -> str:
    if d.month >= 8:
        return f"{d.year}-{str(d.year + 1)[-2:]}"
    return f"{d.year - 1}-{str(d.year)[-2:]}"


def fetch_fixtures(days_from_now: int = 8) -> list[dict]:
    params = {
        "apiKey": settings.ODDS_API_KEY,
        "regions": REGIONS,
        "markets": MARKETS,
        "oddsFormat": "decimal",
        "daysFromNow": days_from_now,
    }
    url = API_URL.format(sport=SPORT) + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "foot-analytics"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
        return json.load(r)


def _parse_odds(bookmaker: dict, home_team: str, away_team: str) -> dict:
    out = {"bookmaker": bookmaker["key"], "timestamp": datetime.now()}
    for market in bookmaker.get("markets", []):
        if market["key"] == "h2h":
            for o in market["outcomes"]:
                name = o["name"]
                if name == "Draw":
                    out["draw"] = float(o["price"])
                elif name == home_team:
                    out["home_win"] = float(o["price"])
                elif name == away_team:
                    out["away_win"] = float(o["price"])
        elif market["key"] == "totals":
            for o in market["outcomes"]:
                if abs(float(o.get("point", 0)) - O2_5_LINE) < 1e-9:
                    if o["name"] == "Over":
                        out["over_2_5"] = float(o["price"])
                    elif o["name"] == "Under":
                        out["under_2_5"] = float(o["price"])
    return out


def _managed_season(session: Session) -> str | None:
    """Latest season in the DB — the one the official PL feed synchronizes
    (see scripts/sync_current_season.py). Odds may attach to its matches, but
    that season's fixtures must never be created here (no ghost placeholders)."""
    row = session.query(Match.season).order_by(Match.season.desc()).first()
    return row[0] if row else None


def _upsert_match(session: Session, f: dict) -> Match | None:
    home_name = resolve_db_name(f["home_team"])
    away_name = resolve_db_name(f["away_team"])

    def get_team(name: str) -> Team:
        t = session.execute(select(Team).where(Team.name == name)).scalar_one_or_none()
        if t is None:
            t = Team(name=name)
            session.add(t)
            session.flush()
        return t

    home, away = get_team(home_name), get_team(away_name)

    match_date = datetime.fromisoformat(f["commence_time"].replace("Z", "+00:00")).date()
    season = season_for(match_date)
    managed = _managed_season(session)

    match = session.execute(
        select(Match).where(
            Match.date == match_date,
            Match.home_team_id == home.id,
            Match.away_team_id == away.id,
        )
    ).scalar_one_or_none()

    if match is None:
        if managed is not None and season == managed:
            # Fixtures for the current season come from the official PL feed;
            # never invent placeholder matches for it.
            return None
        match = Match(
            season=season,
            date=match_date,
            home_team_id=home.id,
            away_team_id=away.id,
            status=MatchStatus.SCHEDULED,
        )
        session.add(match)
        session.flush()
    else:
        match.status = MatchStatus.SCHEDULED

    # refresh odds: drop this fixture's existing snapshot, re-insert fresh
    session.query(Odds).filter(Odds.match_id == match.id).delete()
    return match


def _sync_odds(session: Session, match: Match, bookmaker: dict, home_team: str, away_team: str):
    odds = _parse_odds(bookmaker, home_team, away_team)
    if "home_win" not in odds and "draw" not in odds and "over_2_5" not in odds:
        return  # bookmaker row with nothing useful
    ts = odds.pop("timestamp")
    bm_key = odds.pop("bookmaker")
    match.odds.append(Odds(**odds, bookmaker=bm_key, timestamp=ts))


def sync(api_key: str | None = None) -> dict:
    if api_key:
        settings.ODDS_API_KEY = api_key
    fixtures = fetch_fixtures()
    session = SessionLocal()
    try:
        new_m, updated_odds = 0, 0
        for f in fixtures:
            match = _upsert_match(session, f)
            if match is None:
                continue  # current-season fixture handled by the PL-feed sync
            new_m += 1
            for bm in f.get("bookmakers", []):
                before = len(match.odds)
                # outcome names in h2h markets use the API team names
                _sync_odds(session, match, bm, f["home_team"], f["away_team"])
                if len(match.odds) > before:
                    updated_odds += 1
        session.commit()
        return {"fixtures": new_m, "odds_rows": updated_odds}
    finally:
        session.close()


if __name__ == "__main__":
    result = sync()
    print(json.dumps(result))