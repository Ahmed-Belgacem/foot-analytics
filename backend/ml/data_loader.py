"""Load match data from the DB into a pandas DataFrame for ML use.
Only uses goals + dates (no xG — goals-based model per current scope).
"""

import os
import sys
import time

import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import engine


def load_matches(seasons: list[str] | None = None) -> pd.DataFrame:
    """Return a DataFrame of finished matches with team names and goals."""
    query = """
        SELECT m.id AS match_id,
               m.season,
               m.date,
               m.matchday,
               m.home_goals,
               m.away_goals,
               th.name AS home_team,
               ta.name AS away_team
        FROM matches m
        JOIN teams th ON th.id = m.home_team_id
        JOIN teams ta ON ta.id = m.away_team_id
        WHERE m.home_goals IS NOT NULL AND m.away_goals IS NOT NULL
    """
    params = {}
    if seasons:
        placeholders = ",".join(f"%(s{i})s" for i in range(len(seasons)))
        query += f" AND m.season IN ({placeholders})"
        params = {f"s{i}": s for i, s in enumerate(seasons)}

    df = pd.read_sql_query(query, engine, params=params)
    df["date"] = pd.to_datetime(df["date"])
    df["total_goals"] = df["home_goals"] + df["away_goals"]
    df["result"] = df.apply(
        lambda r: "H" if r["home_goals"] > r["away_goals"]
        else ("A" if r["home_goals"] < r["away_goals"] else "D"),
        axis=1,
    )
    df = df.sort_values("date").reset_index(drop=True)
    return df


# Short-TTL in-memory cache for request paths (analysis/on-demand predictions).
# Writers (ETL / precompute) keep calling the uncached load_matches() directly.
_DF_CACHE: dict[tuple | None, tuple[float, pd.DataFrame]] = {}


def load_matches_cached(seasons: list[str] | None = None, ttl: float = 600.0) -> pd.DataFrame:
    """load_matches() with a short in-memory TTL cache for request handlers."""
    key = tuple(seasons) if seasons else None
    now = time.monotonic()
    hit = _DF_CACHE.get(key)
    if hit is not None and now - hit[0] < ttl:
        return hit[1]
    df = load_matches(seasons)
    _DF_CACHE[key] = (now, df)
    return df


def load_closing_odds(bookmakers: list[str] | None = None) -> pd.DataFrame:
    """Return all closing odds rows for finished matches (home/draw/away)."""
    query = """
        SELECT o.match_id, o.bookmaker, o.home_win, o.draw, o.away_win,
               o.over_2_5, o.under_2_5
        FROM odds o
        JOIN matches m ON m.id = o.match_id
        WHERE m.home_goals IS NOT NULL
    """
    if bookmakers:
        placeholders = ",".join(f"%(b{i})s" for i in range(len(bookmakers)))
        query += f" AND o.bookmaker IN ({placeholders})"
        params = {f"b{i}": b for i, b in enumerate(bookmakers)}
    else:
        params = None

    return pd.read_sql_query(query, engine, params=params)


def implied_prob_from_decimal(odds: float) -> float | None:
    """Convert decimal odds to implied probability."""
    if odds is None or odds <= 1:
        return None
    return 1.0 / odds
