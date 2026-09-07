from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.models import Match, MatchStatus
from app.schemas import Standings, StandingsRow
from app.services.standings_service import compute_standings, detect_current_season

router = APIRouter(prefix="/standings", tags=["standings"])


@router.get("", response_model=Standings)
def get_standings(season: str, db: Session = Depends(get_db)):
    rows = compute_standings(db, season)
    return Standings(season=season, rows=rows)


@router.get("/current", response_model=Standings)
def get_current_standings(db: Session = Depends(get_db)):
    season = detect_current_season(db)
    if not season:
        raise HTTPException(status_code=404, detail="No finished matches in the database")
    rows = compute_standings(db, season)
    return Standings(season=season, rows=rows)