import math

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Prediction
from app.schemas import MatchPrediction, PredictionOut

router = APIRouter(prefix="/predictions", tags=["predictions"])


def _outcome(home: float, draw: float, away: float) -> str:
    return ("H" if home >= draw and home >= away else "D" if draw >= away else "A")


@router.get("/performance")
def prediction_performance(
    season: str | None = Query(None, description="Season, defaults to the latest finished season"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Compare stored predictions against results for resolved matches.

    Accuracy ("win rate"), Brier score and log-loss overall plus breakdowns by
    confidence tier and by predicted outcome. Rows are the individual
    prediction-vs-result comparisons (latest first). Defaults to the current
    (latest finished) season; the history is only as old as the stored
    pre-match predictions, so matches played before the first prediction run
    are reported as unpredicted."""
    target_season = season
    if target_season is None:
        target_season = (
            db.query(func.max(Match.season))
            .filter(Match.status == MatchStatus.FINISHED)
            .scalar()
        )

    finished_total = 0
    if target_season:
        finished_total = (
            db.query(Match)
            .filter(Match.status == MatchStatus.FINISHED, Match.season == target_season)
            .count()
        )

    matches = []
    if target_season:
        matches = (
            db.query(Match)
            .join(Prediction)
            .options(
                selectinload(Match.home_team),
                selectinload(Match.away_team),
                selectinload(Match.predictions),
            )
            .filter(Match.status == MatchStatus.FINISHED, Match.season == target_season)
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
                "expected_home_goals": p.expected_home_goals,
                "expected_away_goals": p.expected_away_goals,
                "model_version": p.model_version,
                "generated_at": p.generated_at.isoformat() if p.generated_at else None,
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
        "season": target_season,
        "total": n,
        "resolved": n,
        "finished_total": finished_total,
        "unpredicted": max(finished_total - n, 0),
        "correct": correct,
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


@router.get("/goals-performance")
def goals_performance(
    season: str | None = Query(None, description="Season, defaults to the latest finished season"),
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    """Over/Under 2.5 and expected-goals accuracy for resolved predictions.

    O/U is scored on the 2.5 line (Over = 3+ goals, no pushes). xG accuracy
    compares the stored pre-match expected goals with the actual score:
    MAE/RMSE/bias for the predicted total plus per-side MAE. Defaults to the
    current (latest finished) season."""
    target_season = season
    if target_season is None:
        target_season = (
            db.query(func.max(Match.season))
            .filter(Match.status == MatchStatus.FINISHED)
            .scalar()
        )

    finished_total = 0
    if target_season:
        finished_total = (
            db.query(Match)
            .filter(Match.status == MatchStatus.FINISHED, Match.season == target_season)
            .count()
        )

    matches = []
    if target_season:
        matches = (
            db.query(Match)
            .join(Prediction)
            .options(
                selectinload(Match.home_team),
                selectinload(Match.away_team),
                selectinload(Match.predictions),
            )
            .filter(Match.status == MatchStatus.FINISHED, Match.season == target_season)
            .order_by(Match.date.asc())
            .all()
        )

    resolved = [m for m in matches if m.predictions and m.home_goals is not None and m.away_goals is not None]

    rows = []
    n = ou_correct = actual_over_count = 0
    brier_sum = logloss_sum = 0.0
    over_hits: list[bool] = []
    under_hits: list[bool] = []
    abs_total = sq_total = bias_total = abs_home = abs_away = 0.0
    within_1 = 0

    for m in resolved:
        p = m.predictions[0]
        total_goals = m.home_goals + m.away_goals
        over_prob = p.over_2_5_prob if p.over_2_5_prob is not None else 0.5
        under_prob = p.under_2_5_prob if p.under_2_5_prob is not None else 1 - over_prob

        actual_over = total_goals > 2.5
        pick_over = over_prob >= under_prob
        correct = pick_over == actual_over

        n += 1
        ou_correct += int(correct)
        actual_over_count += int(actual_over)
        brier_sum += (over_prob - (1 if actual_over else 0)) ** 2
        logloss_sum += -math.log(max(over_prob if actual_over else under_prob, 1e-9))
        (over_hits if pick_over else under_hits).append(correct)

        pred_home = p.expected_home_goals or 0.0
        pred_away = p.expected_away_goals or 0.0
        pred_total = pred_home + pred_away
        home_err = pred_home - m.home_goals
        away_err = pred_away - m.away_goals
        total_err = pred_total - total_goals

        abs_total += abs(total_err)
        sq_total += total_err**2
        bias_total += total_err
        abs_home += abs(home_err)
        abs_away += abs(away_err)
        within_1 += int(abs(total_err) <= 1.0)

        rows.append(
            {
                "match_id": m.id,
                "date": m.date.isoformat(),
                "season": m.season,
                "home": m.home_team.name if m.home_team else "?",
                "away": m.away_team.name if m.away_team else "?",
                "home_goals": m.home_goals,
                "away_goals": m.away_goals,
                "total_goals": total_goals,
                "over_prob": over_prob,
                "under_prob": under_prob,
                "pick": "over" if pick_over else "under",
                "actual": "over" if actual_over else "under",
                "correct": correct,
                "expected_home_goals": pred_home,
                "expected_away_goals": pred_away,
                "expected_total_goals": round(pred_total, 3),
                "home_error": round(home_err, 3),
                "away_error": round(away_err, 3),
                "total_error": round(total_err, 3),
                "within_1": abs(total_err) <= 1.0,
            }
        )

    def side(hits: list[bool]) -> dict:
        return {
            "count": len(hits),
            "correct": sum(1 for c in hits if c),
            "accuracy": round(sum(1 for c in hits if c) / len(hits), 4) if hits else None,
        }

    return {
        "season": target_season,
        "total": n,
        "finished_total": finished_total,
        "unpredicted": max(finished_total - n, 0),
        "over_under": {
            "accuracy": round(ou_correct / n, 4) if n else None,
            "brier": round(brier_sum / n, 4) if n else None,
            "log_loss": round(logloss_sum / n, 4) if n else None,
            "actual_over": actual_over_count,
            "actual_under": n - actual_over_count,
            "over": side(over_hits),
            "under": side(under_hits),
        },
        "xg": {
            "mae_total": round(abs_total / n, 3) if n else None,
            "rmse_total": round((sq_total / n) ** 0.5, 3) if n else None,
            "bias_total": round(bias_total / n, 3) if n else None,
            "mae_home": round(abs_home / n, 3) if n else None,
            "mae_away": round(abs_away / n, 3) if n else None,
            "within_1": round(within_1 / n, 4) if n else None,
        },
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