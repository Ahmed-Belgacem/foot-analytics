from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Prediction
from app.schemas import MatchOut

router = APIRouter(prefix="/predictions", tags=["predictions"])


@router.get("", response_model=list[MatchOut])
def upcoming_predictions(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    future_predicted = (
        db.query(Match)
        .join(Prediction)
        .options(joinedload(Match.home_team), joinedload(Match.away_team))
        .filter(Match.status == MatchStatus.SCHEDULED)
        .order_by(Match.date.asc())
        .limit(limit)
        .all()
    )
    return future_predicted
