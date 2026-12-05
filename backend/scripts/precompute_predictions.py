"""Fit the Poisson model on all finished matches and write Prediction rows
for every scheduled (upcoming) fixture. Run after sync_live.py.
"""

import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session
from sqlalchemy import exists, func

from app.db.session import SessionLocal
from app.models.models import Match, MatchStatus, Prediction
from app.services.predictor import predict_match
from ml.data_loader import load_matches

MODEL_VERSION = "poisson-v1"


def _store(db: Session, match: Match, pred: dict) -> None:
    def f(key):
        v = pred.get(key)
        return float(v) if v is not None else None

    db.query(Prediction).filter(Prediction.match_id == match.id).delete()
    db.add(
        Prediction(
            match_id=match.id,
            home_win_prob=f("home_win"),
            draw_prob=f("draw"),
            away_win_prob=f("away_win"),
            over_2_5_prob=f("over_2_5"),
            under_2_5_prob=f("under_2_5"),
            expected_home_goals=f("expected_home_goals"),
            expected_away_goals=f("expected_away_goals"),
            confidence_score=f("confidence"),
            model_version=MODEL_VERSION,
            generated_at=datetime.now(),
        )
    )


def precompute(db: Session | None = None, force_scheduled: bool = False) -> int:
    own = db is None
    db = db or SessionLocal()
    try:
        all_finished = load_matches()
        count = 0

        # Scheduled predictions only need a recompute when the training data
        # gained a finished match AFTER they were generated (each unique match
        # date triggers a fresh ~8s model fit, so this avoids ~6 min refits
        # every scheduler tick). Force with force_scheduled=True.
        newest_finished = (
            db.query(func.max(Match.date))
            .filter(Match.status == MatchStatus.FINISHED)
            .scalar()
        )
        scheduled_count = db.query(Match).filter(Match.status == MatchStatus.SCHEDULED).count()
        stale_scheduled = (
            db.query(Prediction)
            .join(Match, Prediction.match_id == Match.id)
            .filter(
                Match.status == MatchStatus.SCHEDULED,
                Prediction.generated_at <= (newest_finished or datetime.min),
            )
            .first()
        ) if scheduled_count else None
        scheduled_present = scheduled_count > 0 and stale_scheduled is None

        if force_scheduled or not scheduled_present:
            upcoming = (
                db.query(Match)
                .filter(Match.status == MatchStatus.SCHEDULED)
                .order_by(Match.date.asc())
                .all()
            )
            for match in upcoming:
                if not match.home_team or not match.away_team:
                    continue
                pred = predict_match(match.home_team.name, match.away_team.name, match.date, all_finished)
                _store(db, match, pred)
                count += 1

        # Retro backfill: resolved fixtures with no stored prediction. The
        # model only sees matches strictly before each fixture's kickoff
        # (predict_match -> date < up_to), so this is exactly what the model
        # would have predicted pre-match — it feeds the model-performance page.
        finished_missing = (
            db.query(Match)
            .filter(
                Match.status == MatchStatus.FINISHED,
                ~exists().where(Prediction.match_id == Match.id),
            )
            .all()
        )
        for match in finished_missing:
            if not match.home_team or not match.away_team:
                continue
            pred = predict_match(match.home_team.name, match.away_team.name, match.date, all_finished)
            _store(db, match, pred)
            count += 1

        db.commit()
        return count
    finally:
        if own:
            db.close()


if __name__ == "__main__":
    n = precompute()
    print(f"predicted {n} scheduled fixtures")