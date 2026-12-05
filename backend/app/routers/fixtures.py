"""Fixtures hub: one season of matches with team, prediction and best-price
summary attached, so the frontend can group fixtures by day without making a
request per match."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy import func
from sqlalchemy.orm import Session, selectinload

from app.db.session import get_db
from app.models.models import Match, MatchStatus, Prediction
from app.schemas import (
    FixtureOdds,
    FixtureOut,
    FixturePrediction,
    FixturesResponse,
    FixtureTeam,
    SeasonInfo,
    SeasonsResponse,
)
from app.services.standings_service import detect_current_season

router = APIRouter(prefix="/fixtures", tags=["fixtures"])

_STATUS_FILTERS = {
    "all": None,
    "upcoming": MatchStatus.SCHEDULED,
    "results": MatchStatus.FINISHED,
}


def _best_odds(odds_rows) -> FixtureOdds | None:
    """Highest valid price per market across all bookmakers."""
    best: dict[str, float] = {}
    for row in odds_rows:
        for key in ("home_win", "draw", "away_win", "over_2_5", "under_2_5"):
            price = getattr(row, key, None)
            if price is None or price <= 1:
                continue
            if key not in best or price > best[key]:
                best[key] = price
    if not best:
        return None
    return FixtureOdds(**best)


def _latest_prediction(predictions) -> Prediction | None:
    if not predictions:
        return None
    return max(predictions, key=lambda p: p.generated_at)


@router.get("", response_model=FixturesResponse)
def list_fixtures(
    season: str | None = Query(None, description="Defaults to the current season"),
    status: str = Query("all", pattern="^(all|upcoming|results)$"),
    limit: int | None = Query(None, ge=1, le=1000),
    db: Session = Depends(get_db),
):
    target = season or detect_current_season(db)
    if not target:
        return FixturesResponse(season="", total=0, matches=[])

    query = (
        db.query(Match)
        .options(
            selectinload(Match.home_team),
            selectinload(Match.away_team),
            selectinload(Match.predictions),
            selectinload(Match.odds),
        )
        .filter(Match.season == target)
    )

    status_filter = _STATUS_FILTERS[status]
    if status_filter is not None:
        query = query.filter(Match.status == status_filter)

    matches = query.order_by(
        Match.date.asc(), Match.time.asc(), Match.id.asc()
    )
    if limit is not None:
        matches = matches.limit(limit)
    matches = matches.all()

    output: list[FixtureOut] = []
    for match in matches:
        prediction = _latest_prediction(match.predictions)
        output.append(
            FixtureOut(
                id=match.id,
                season=match.season,
                matchday=match.matchday,
                date=match.date,
                time=match.time,
                status=match.status.value if match.status else "scheduled",
                home_goals=match.home_goals,
                away_goals=match.away_goals,
                home_team=(
                    FixtureTeam(
                        id=match.home_team.id,
                        name=match.home_team.name,
                        short_name=match.home_team.short_name,
                    )
                    if match.home_team
                    else None
                ),
                away_team=(
                    FixtureTeam(
                        id=match.away_team.id,
                        name=match.away_team.name,
                        short_name=match.away_team.short_name,
                    )
                    if match.away_team
                    else None
                ),
                prediction=(
                    FixturePrediction(
                        home_win=prediction.home_win_prob,
                        draw=prediction.draw_prob,
                        away_win=prediction.away_win_prob,
                        over_2_5=prediction.over_2_5_prob,
                        under_2_5=prediction.under_2_5_prob,
                        expected_home_goals=prediction.expected_home_goals,
                        expected_away_goals=prediction.expected_away_goals,
                        confidence=prediction.confidence_score,
                        model_version=prediction.model_version,
                        generated_at=prediction.generated_at,
                    )
                    if prediction
                    else None
                ),
                odds=_best_odds(match.odds),
            )
        )

    return FixturesResponse(season=target, total=len(output), matches=output)


@router.get("/seasons", response_model=SeasonsResponse)
def list_seasons(db: Session = Depends(get_db)):
    rows = (
        db.query(Match.season, func.count(Match.id))
        .group_by(Match.season)
        .order_by(Match.season.desc())
        .all()
    )
    current = detect_current_season(db)
    return SeasonsResponse(
        current=current,
        seasons=[
            SeasonInfo(season=season, matches=count, current=season == current)
            for season, count in rows
        ],
    )
