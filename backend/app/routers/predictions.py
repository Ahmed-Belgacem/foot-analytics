import math

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Prediction
from app.schemas import MatchPrediction, PredictionOut

router = APIRouter(prefix="/predictions", tags=["predictions"])


def _outcome(home: float, draw: float, away: float) -> str:
    return ("H" if home >= draw and home >= away else "D" if draw >= away else "A")


@router.get("/performance")
def prediction_performance(
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Compare stored predictions against results for resolved matches.

    Accuracy ("win rate"), Brier score and log-loss overall plus breakdowns by
    confidence tier and by predicted outcome. Rows are the individual
    prediction-vs-result comparisons (latest first)."""
    matches = (
        db.query(Match)
        .join(Prediction)
        .options(
            selectinload(Match.home_team),
            selectinload(Match.away_team),
            selectinload(Match.predictions),
        )
        .filter(Match.status == MatchStatus.FINISHED)
        .order_by(Match.date.asc())
        .all()
    )

    resolved = [m for m in matches if m.predictions and m.home_goals is not None and m.away_goals is not None]

    def actual(m) -> str:
        return "H" if m.home_goals > m.away_goals else ("A" if m.home_goals < m.away_goals else "D")

    rows = []
    n = correct = 0
    brier_sum = 0.0
    logloss_sum = 0.0
    conf_correct: dict[str, list[int]] = {}
    outcome_stats: dict[str, list[bool]] = {}

    for m in resolved:
        p = m.predictions[0]
        home, draw, away = p.home_win_prob, p.draw_prob, p.away_win_prob
        pick = _outcome(home, draw, away)
        res = actual(m)
        ok = pick == res
        n += 1
        correct += int(ok)

        probs = {
            "home": home or 0.0,
            "draw": draw or 0.0,
            "away": away or 0.0,
        }
        # one-hot of the true result
        if res == "H":
            brier_sum += (home - 1) ** 2 + (draw - 0) ** 2 + (away - 0) ** 2
            logloss_sum += -math.log(max(home, 1e-9))
        elif res == "D":
            brier_sum += (home - 0) ** 2 + (draw - 1) ** 2 + (away - 0) ** 2
            logloss_sum += -math.log(max(draw, 1e-9))
        else:
            brier_sum += (home - 0) ** 2 + (draw - 0) ** 2 + (away - 1) ** 2
            logloss_sum += -math.log(max(away, 1e-9))

        conf = p.confidence_score
        tier = "none"
        if conf is not None:
            tier = "high" if conf >= 20 else ("med" if conf >= 10 else "low")
        conf_correct.setdefault(tier, []).append(int(ok))
        outcome_stats.setdefault(pick, []).append(ok)

        rows.append(
            {
                "match_id": m.id,
                "date": m.date.isoformat(),
                "season": m.season,
                "home": m.home_team.name if m.home_team else "?",
                "away": m.away_team.name if m.away_team else "?",
                "home_goals": m.home_goals,
                "away_goals": m.away_goals,
                "pick": pick,
                "probs": probs,
                "confidence": conf,
                "correct": ok,
            }
        )

    def acc(items) -> float | None:
        return round(sum(1 for c in items if c) / len(items), 3) if items else None

    tiers = []
    for tier in ("high", "med", "low", "none"):
        items = conf_correct.get(tier, [])
        tiers.append(
            {
                "tier": tier,
                "count": len(items),
                "correct": sum(1 for c in items if c),
                "accuracy": acc(items),
            }
        )

    outcome_breakdown = []
    for pick in ("H", "D", "A"):
        items = outcome_stats.get(pick, [])
        outcome_breakdown.append(
            {
                "pick": pick,
                "count": len(items),
                "correct": sum(1 for c in items if c),
                "accuracy": acc(items),
            }
        )

    return {
        "total": n,
        "resolved": n,
        "accuracy": round(correct / n, 4) if n else None,
        "brier": round(brier_sum / n, 4) if n else None,
        "log_loss": round(logloss_sum / n, 4) if n else None,
        "avg_confidence": round(
            sum(p.confidence_score or 0 for p in (m.predictions[0] for m in resolved)) / n, 1
        )
        if n
        else None,
        "by_confidence": tiers,
        "by_outcome": outcome_breakdown,
        "rows": rows[-limit:][::-1],
    }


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