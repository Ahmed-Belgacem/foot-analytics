"""Minimal client for the Premier League public feed (footballapi.pulselive.com).

Same backend premierleague.com uses. Provides the fixture schedule and, once
announced (~1h before kickoff), confirmed team lineups per fixture.

Unofficial: field names/layout can change without notice.
"""

import json
import urllib.parse
import urllib.request
from datetime import date, datetime, timezone

from app.core.team_map import resolve_db_name

BASE = "https://footballapi.pulselive.com/football"
HEADERS = {"Origin": "https://www.premierleague.com", "User-Agent": "Mozilla/5.0"}


def _get(path: str, params: dict | None = None, timeout: int = 30) -> dict:
    url = BASE + path
    if params:
        url += "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.load(r)


def current_comp_season(today: date | None = None) -> dict:
    """Premier League (comp 1) season covering `today`: {id, label}."""
    today = today or date.today()
    start_year = today.year if today.month >= 8 else today.year - 1
    data = _get(
        "/competitions/1/compseasons",
        {"page": 0, "pageSize": 100, "statuses": "A,C"},
    )
    for s in sorted(data.get("content", []), key=lambda s: s["id"], reverse=True):
        if str(start_year) in (s.get("label") or ""):
            return {"id": s["id"], "label": s["label"]}
    raise RuntimeError(f"no compSeason found for year {start_year}")


def list_fixtures(comp_season_id, page_size: int = 40) -> list[dict]:
    """All fixtures for a compSeason. Each entry has id, kickoff,
    gameweek, status and teams[].teams[].name/id."""
    out: list[dict] = []
    page = 0
    while True:
        data = _get(
            "/fixtures",
            {
                "comps": 1,
                "compSeasons": int(comp_season_id),
                "altIds": "true",
                "pageSize": page_size,
                "page": page,
            },
        )
        content = data.get("content", [])
        out.extend(content)
        pi = data.get("pageInfo", {})
        if (page + 1) * page_size >= pi.get("numEntries", len(out)):
            return out
        page += 1


def get_fixture(fixture_id) -> dict:
    """Full fixture detail incl. teamLists (confirmed lineups) when announced."""
    return _get(f"/fixtures/{int(fixture_id)}", {"altIds": "true"})


def parse_team_lists(fixture: dict) -> dict:
    """Map fixture.teamLists to {home: lineups|None, away: lineups|None}.

    A side's value is None until lineups are announced (~1h before kickoff).
    """
    order = {}
    names = {}
    for i, t in enumerate(fixture.get("teams", [])):
        team = t.get("team", {})
        order[team.get("id")] = i
        names[team.get("id")] = team.get("name")

    def fmt_players(entries):
        return [
            {
                "name": p.get("name", {}).get("display"),
                "position": (p.get("info") or {}).get("position"),
                "position_info": (p.get("info") or {}).get("positionInfo"),
                "shirt_number": p.get("matchShirtNumber"),
                "captain": bool(p.get("captain")),
                "player_id": p.get("id"),
            }
            for p in entries or []
        ]

    out = {"home": None, "away": None}
    for tl in fixture.get("teamLists") or []:
        if not tl or tl.get("teamId") is None:
            continue
        side = "home" if order.get(tl.get("teamId")) == 0 else "away"
        out[side] = {
            "team_id": tl.get("teamId"),
            "team_name": names.get(tl.get("teamId")),
            "formation": (tl.get("formation") or {}).get("label"),
            "lineup": fmt_players(tl.get("lineup")),
            "substitutes": fmt_players(tl.get("substitutes")),
        }
    return out


def fixture_date(fixture: dict) -> date:
    millis = (fixture.get("kickoff") or {}).get("millis")
    if not millis:
        return date.min
    return datetime.fromtimestamp(millis / 1000, tz=timezone.utc).date()


def fixture_teams(fixture: dict) -> tuple[str, str]:
    """DB-normalized (home, away) team names for a pulselive fixture."""
    teams = fixture.get("teams", [])
    if len(teams) < 2:
        return "", ""
    return resolve_db_name(teams[0]["team"]["name"]), resolve_db_name(teams[1]["team"]["name"])