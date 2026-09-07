from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload
from datetime import date, timedelta

from app.db.session import get_db
from app.models.models import Match, Team, MatchStatus
from app.schemas import MatchList, MatchDetail

router = APIRouter(prefix="/matches", tags=["matches"])


@router.get("", response_model=MatchList)
def list_matches(
    upcoming: bool = True,
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Match).options(
        joinedload(Match.home_team), joinedload(Match.away_team)
    )

    if upcoming:
        query = query.filter(Match.status == MatchStatus.SCHEDULED)
        query = query.order_by(Match.date.asc())
    else:
        query = query.order_by(Match.date.desc())

    total = query.count()
    matches = query.limit(limit).all()
    return {"matches": matches, "total": total}


@router.get("/{match_id}/analysis")
def get_match_analysis(match_id: int, db: Session = Depends(get_db)):
    from app.services.predictor import analyze_match
    return analyze_match(match_id, db)


@router.get("/{match_id}", response_model=MatchDetail)
def get_match(match_id: int, db: Session = Depends(get_db)):
    match = (
        db.query(Match)
        .options(
            joinedload(Match.home_team),
            joinedload(Match.away_team),
            joinedload(Match.odds),
            joinedload(Match.predictions),
        )
        .filter(Match.id == match_id)
        .one()
    )
    return match
