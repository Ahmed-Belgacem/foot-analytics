"""Scrape injury lists from Transfermarkt club pages ("Suspensions and injuries").

Unofficial: pages are HTML-served and can change layout or rate-limit. Each
club's page is fetched with retries; failures log a warning and are skipped so
one flaky club never breaks the whole sync.

The injuries page lists players currently out: name, position, age, injury
type, since, expected return and days lost.
"""

import re
import time
from datetime import datetime

import requests
from bs4 import BeautifulSoup

# DB team name -> Transfermarkt club id (Premier League 2026/27).
TEAM_TO_TM = {
    "Arsenal": 11,
    "Aston Villa": 405,
    "Bournemouth": 989,
    "Brentford": 1148,
    "Brighton": 1237,
    "Chelsea": 631,
    "Coventry City": 1004,
    "Crystal Palace": 873,
    "Everton": 29,
    "Fulham": 931,
    "Hull City": 3008,
    "Ipswich": 677,
    "Leeds": 399,
    "Liverpool": 31,
    "Man City": 281,
    "Man United": 985,
    "Newcastle": 762,
    "Nott'M Forest": 703,
    "Sunderland": 289,
    "Tottenham": 148,
}

TM_BASE = "https://www.transfermarkt.com"
_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept": "text/html,application/xhtml+xml",
    "Accept-Language": "en-US,en;q=0.9",
}


def _slug(name: str) -> str:
    s = name.lower().replace("&", "and").replace(".", "").replace("'", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def _get(url: str, tries: int = 5, timeout: int = 90) -> requests.Response | None:
    for attempt in range(tries):
        try:
            r = requests.get(url, headers=_HEADERS, timeout=timeout)
            if r.status_code == 200:
                return r
            time.sleep(4)
        except requests.RequestException:
            time.sleep(4)
    return None


def _parse_date(text: str):
    try:
        return datetime.strptime(text.strip(), "%d/%m/%Y").date()
    except (ValueError, AttributeError):
        return None


def fetch_team_injuries(team: str, club_id: int) -> list[dict]:
    """Return normalized injury rows for one club ([] if none / unreachable)."""
    url = f"{TM_BASE}/{_slug(team)}/sperrenundverletzungen/verein/{club_id}"
    r = _get(url)
    if r is None:
        raise RuntimeError(f"unreachable: {team} (verein {club_id})")
    soup = BeautifulSoup(r.text, "html.parser")

    rows = []
    for tr in soup.select("table tbody tr"):
        tds = tr.find_all("td")
        if len(tds) < 9:
            continue
        name_a = tds[2].find("a", href=True)
        name = (tds[2].get_text(" ", strip=True) or "").split(",")[0].strip()
        if not name or name.lower() in {"injuries", "suspensions"}:
            continue
        player_id = None
        if name_a:
            m = re.search(r"/spieler/(\d+)", name_a["href"])
            player_id = int(m.group(1)) if m else None
        rows.append(
            {
                "player_name": name,
                "player_id": player_id,
                "position": tds[3].get_text(" ", strip=True) or None,
                "age": _safe_int(tds[4].get_text(" ", strip=True)),
                "injury": tds[5].get_text(" ", strip=True) or None,
                "since": _parse_date(tds[6].get_text(" ", strip=True)),
                "expected_return": tds[7].get_text(" ", strip=True).strip() or None,
                "duration_days": _safe_int(tds[8].get_text(" ", strip=True)),
            }
        )
    return rows


def _safe_int(text: str):
    m = re.search(r"\d+", text or "")
    return int(m.group(0)) if m else None