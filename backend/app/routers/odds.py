from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Odds
from app.schemas import OddsOut

router = APIRouter(prefix="/odds", tags=["odds"])


@router.get("/{match_id}", response_model=list[OddsOut])
def get_match_odds(match_id: int, db: Session = Depends(get_db)):
    odds = db.query(Odds).filter(Odds.match_id == match_id).all()
    return odds
