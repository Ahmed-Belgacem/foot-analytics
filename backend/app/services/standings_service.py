"""Standings computation shared by the standings and teams routers."""

from sqlalchemy.orm import Session

from app.models.models import Match, MatchStatus, Team
from app.schemas import StandingsRow


def detect_current_season(db: Session) -> str | None:
    """Latest season with finished matches (auto-advances once a new season
    kicks off and results land)."""
    row = (
        db.query(Match.season)
        .filter(Match.status == MatchStatus.FINISHED)
        .order_by(Match.season.desc())
        .first()
    )
    return row[0] if row else None


def compute_standings(db: Session, season: str) -> list[StandingsRow]:
    finished = (
        db.query(Match)
        .filter(Match.season == season, Match.status == MatchStatus.FINISHED)
        .all()
    )

    team_stats = {}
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

    db_teams = {t.id: t for t in db.query(Team).all()}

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