from fastapi import APIRouter, Depends, Query

from app.db.session import get_db
from app.models.models import Match
from app.services import value as value_service

router = APIRouter(tags=["value"])


@router.get("/matches/{match_id}/value")
def get_match_value(match_id: int, db=Depends(get_db)):
    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        from fastapi import HTTPException
        raise HTTPException(404, "match not found")
    return value_service.value_for_match(match, db)


@router.get("/values/today")
def value_bets_today(min_ev: float = Query(0.05, ge=0.0, le=0.5), limit: int = Query(20, ge=1, le=100), db=Depends(get_db)):
    return value_service.find_value_bets(db, min_ev=min_ev, limit=limit)