from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.models.models import Match, MatchStatus
from app.schemas import Standings, StandingsRow
from app.services.standings_service import compute_standings

router = APIRouter(prefix="/standings", tags=["standings"])


@router.get("", response_model=Standings)
def get_standings(season: str, db: Session = Depends(get_db)):
    rows = compute_standings(db, season)
    return Standings(season=season, rows=rows)