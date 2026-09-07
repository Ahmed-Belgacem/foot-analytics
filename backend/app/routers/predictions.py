from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Prediction
from app.schemas import MatchPrediction, PredictionOut

router = APIRouter(prefix="/predictions", tags=["predictions"])


@router.get("", response_model=list[MatchPrediction])
def upcoming_predictions(limit: int = Query(20, ge=1, le=100), db: Session = Depends(get_db)):
    """Scheduled matches that have a stored model prediction
    (incl. confidence, probs, expected goals)."""
    future_predicted = (
        db.query(Match)
        .join(Prediction)
        .options(
            selectinload(Match.home_team),
            selectinload(Match.away_team),
            selectinload(Match.predictions),
        )
        .filter(Match.status == MatchStatus.SCHEDULED)
        .order_by(Match.date.asc())
        .limit(limit)
        .all()
    )

    result = []
    for m in future_predicted:
        p = m.predictions[0] if m.predictions else None
        result.append(
            MatchPrediction(
                id=m.id,
                season=m.season,
                matchday=m.matchday,
                date=m.date,
                time=m.time,
                home_team_id=m.home_team_id,
                away_team_id=m.away_team_id,
                home_goals=m.home_goals,
                away_goals=m.away_goals,
                status=m.status.value if m.status else None,
                home_team=m.home_team,
                away_team=m.away_team,
                prediction=PredictionOut.model_validate(p) if p else None,
            )
        )
    return result