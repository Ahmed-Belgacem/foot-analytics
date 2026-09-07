"""Fit the Poisson model on all finished matches and write Prediction rows
for every scheduled (upcoming) fixture. Run after sync_live.py.
"""

import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from sqlalchemy.orm import Session

from app.db.session import SessionLocal
from app.models.models import Match, MatchStatus, Prediction
from app.services.predictor import predict_match
from ml.data_loader import load_matches

MODEL_VERSION = "poisson-v1"


def precompute(db: Session | None = None) -> int:
    own = db is None
    db = db or SessionLocal()
    try:
        all_finished = load_matches()
        upcoming = (
            db.query(Match)
            .filter(Match.status == MatchStatus.SCHEDULED)
            .order_by(Match.date.asc())
            .all()
        )
        count = 0
        for match in upcoming:
            if not match.home_team or not match.away_team:
                continue
            pred = predict_match(match.home_team.name, match.away_team.name, match.date, all_finished)
            def f(key):
                v = pred.get(key)
                return float(v) if v is not None else None
            # upsert: replace any previous prediction for this fixture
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
            count += 1
        db.commit()
        return count
    finally:
        if own:
            db.close()


if __name__ == "__main__":
    n = precompute()
    print(f"predicted {n} scheduled fixtures")