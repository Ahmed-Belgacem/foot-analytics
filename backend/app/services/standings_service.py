"""Standings computation shared by the standings and teams routers."""

from sqlalchemy.orm import Session

from app.models.models import Match, MatchStatus, Team
from app.schemas import StandingsRow


def detect_current_season(db: Session) -> str | None:
    """Latest season present in the DB (the season we have data for).
    Once a new season's fixtures land, this auto-advances to it even if no
    results are in yet."""
    row = db.query(Match.season).order_by(Match.season.desc()).first()
    return row[0] if row else None


def compute_standings(db: Session, season: str) -> list[StandingsRow]:
    # Every team that is a participant in this season gets a row (even with 0
    # played), so a fresh season shows the full league table ready to fill in.
    season_teams = sorted(
        {
            t
            for (t,) in db.query(Match.home_team_id)
            .filter(Match.season == season)
            .union(db.query(Match.away_team_id).filter(Match.season == season))
        }
    )
    db_teams = {t.id: t for t in db.query(Team).all()}

    team_stats = {
        tid: dict(played=0, won=0, drawn=0, lost=0, goals_for=0, goals_against=0, points=0)
        for tid in season_teams
    }

    finished = (
        db.query(Match)
        .filter(Match.season == season, Match.status == MatchStatus.FINISHED)
        .all()
    )
    for m in finished:
        if m.home_goals is None or m.away_goals is None:
            continue
        for tid, gf, ga in [
            (m.home_team_id, m.home_goals, m.away_goals),
            (m.away_team_id, m.away_goals, m.home_goals),
        ]:
            s = team_stats.setdefault(
                tid,
                dict(played=0, won=0, drawn=0, lost=0, goals_for=0, goals_against=0, points=0),
            )
            s["played"] += 1
            s["goals_for"] += gf
            s["goals_against"] += ga
            if gf > ga:
                s["won"] += 1; s["points"] += 3
            elif gf < ga:
                s["lost"] += 1
            else:
                s["drawn"] += 1; s["points"] += 1

    rows = []
    for tid, s in team_stats.items():
        team = db_teams.get(tid)
        rows.append(
            StandingsRow(
                position=0,
                team_id=tid,
                team_name=team.name if team else str(tid),
                played=s["played"],
                won=s["won"],
                drawn=s["drawn"],
                lost=s["lost"],
                goals_for=s["goals_for"],
                goals_against=s["goals_against"],
                goal_difference=s["goals_for"] - s["goals_against"],
                points=s["points"],
            )
        )

    rows.sort(key=lambda r: (-r.points, -r.goal_difference, -r.goals_for))
    for i, r in enumerate(rows, start=1):
        r.position = i
    return rows