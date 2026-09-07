"""Model prediction service — produces 1X2 probabilities for a match
by fitting the Poisson model on all data strictly before the match date.
"""

import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches
from ml.poisson_model import PoissonModel

_MODEL_CACHE = {}
_CACHE_MAX_DATE = None


def _all_before(df: pd.DataFrame, up_to: pd.Timestamp) -> pd.DataFrame:
    return df[df["date"] < up_to]


def predict_match(home_team: str, away_team: str, match_date, all_df: pd.DataFrame | None = None) -> dict:
    """Fit on all matches before match_date and predict probs for the matchup.
    Caches the fitted model per match date (rew/refit only when date advances)."""
    up_to = pd.Timestamp(match_date)
    if all_df is None:
        all_df = load_matches()

    train = _all_before(all_df, up_to)

    # time-decay weights matching the validated backtest config (decay=400d)
    age_days = (up_to - train["date"]).dt.days.clip(lower=0)
    weights = np.exp(-age_days / 400.0)

    model = PoissonModel(reg=0.5)
    model.fit(train, weights=weights)
    probs = model.predict_proba(home_team, away_team)
    probs["model_fit_span"] = f"{train['season'].min() if len(train) else 'n/a'} - {train['season'].max() if len(train) else 'n/a'}"

    # Confidence: based on the distance from uniform. Higher abs deviation from
    # the "market uncertainty" = clearer signal. Use 1 - normalized entropy.
    import math
    p = [probs["home_win"], probs["draw"], probs["away_win"]]
    entropy = -sum(x * math.log2(x) for x in p if x > 0)
    max_entropy = math.log2(3)
    # confidence from 0 (uniform) to 100 (extreme)
    confidence = int(round((1 - entropy / max_entropy) * 100))
    probs["confidence"] = confidence

    return probs


def analyze_match(match_id: int, db) -> dict:
    """Full analysis: model prediction + team stats for one match."""
    from app.models.models import Match

    match = db.query(Match).filter(Match.id == match_id).first()
    if not match:
        raise ValueError(f"Match {match_id} not found")

    probs = None
    if match.home_team and match.away_team:
        probs = predict_match(match.home_team.name, match.away_team.name, match.date)

    from app.services.stats import compute_match_analysis
    return compute_match_analysis(match_id, db, prediction=probs)