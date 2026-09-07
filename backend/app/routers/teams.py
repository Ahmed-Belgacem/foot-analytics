"""Team profile endpoint: season record, form, splits, recent results, upcoming."""

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Team
from app.services.standings_service import compute_standings, detect_current_season

router = APIRouter(prefix="/teams", tags=["teams"])


@router.get("/{team_id}")
def get_team(team_id: int, season: str | None = None, db: Session = Depends(get_db)):
    team = db.get(Team, team_id)
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    if season is None:
        season = detect_current_season(db)
    if season is None:
        raise HTTPException(status_code=404, detail="No finished matches in the database")

    finished = (
        db.query(Match)
        .filter(Match.season == season, Match.status == MatchStatus.FINISHED)
        .filter((Match.home_team_id == team_id) | (Match.away_team_id == team_id))
        .order_by(Match.date.asc())
        .all()
    )

    played = won = drawn = lost = gf = ga = 0
    form = []
    results = []
    home_rec = dict(played=0, won=0, drawn=0, lost=0, goals_for=0, goals_against=0)
    away_rec = dict(played=0, won=0, drawn=0, lost=0, goals_for=0, goals_against=0)
    for m in finished:
        home = m.home_team_id == team_id
        t_gf, t_ga = (m.home_goals, m.away_goals) if home else (m.away_goals, m.home_goals)
        played += 1
        gf += t_gf
        ga += t_ga
        rec = home_rec if home else away_rec
        rec["played"] += 1
        rec["goals_for"] += t_gf
        rec["goals_against"] += t_ga
        if t_gf > t_ga:
            won += 1
            form.append("W")
            rec["won"] += 1
        elif t_gf < t_ga:
            lost += 1
            form.append("L")
            rec["lost"] += 1
        else:
            drawn += 1
            form.append("D")
            rec["drawn"] += 1
        opponent = m.away_team.name if home else m.home_team.name
        results.append(
            {
                "match_id": m.id,
                "date": m.date.isoformat(),
                "home": home,
                "opponent": opponent,
                "goals_for": t_gf,
                "goals_against": t_ga,
                "result": form[-1],
            }
        )
    results_reversed = list(reversed(results))

    # league position via shared standings computation
    position = next(
        (r.position for r in compute_standings(db, season) if r.team_id == team_id),
        None,
    )

    upcoming = (
        db.query(Match)
        .filter(Match.status == MatchStatus.SCHEDULED)
        .filter((Match.home_team_id == team_id) | (Match.away_team_id == team_id))
        .order_by(Match.date.asc())
        .all()
    )

    def opponent_of(m: Match) -> str:
        if m.home_team_id == team_id:
            return m.away_team.name if m.away_team else "?"
        return m.home_team.name if m.home_team else "?"

    return {
        "team": {"id": team.id, "name": team.name, "short_name": team.short_name},
        "season": season,
        "position": position,
        "record": {
            "played": played, "won": won, "drawn": drawn, "lost": lost,
            "goals_for": gf, "goals_against": ga,
            "goal_difference": gf - ga, "points": won * 3 + drawn,
            "points_per_game": round((won * 3 + drawn) / played, 2) if played else 0.0,
        },
        "form": form[-6:],
        "home_record": home_rec,
        "away_record": away_rec,
        "recent_results": results_reversed[:10],
        "upcoming": [
            {
                "match_id": m.id,
                "date": m.date.isoformat(),
                "home": m.home_team.name if m.home_team else "?",
                "away": m.away_team.name if m.away_team else "?",
                "is_home": m.home_team_id == team_id,
                "opponent": opponent_of(m),
            }
            for m in upcoming
        ],
    }