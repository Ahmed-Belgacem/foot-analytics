"""Value-bet engine: compare model probabilities against bookmaker prices.

Uses the *stored* prediction + odds snapshot for a match (fast, no refit).
For every outcome it finds the best price among the snapshot bookmakers and
computes:
  - implied prob (margin removed, proportional normalization)
  - fair odds = 1 / model_prob
  - edge  = model_prob - implied_prob
  - EV%   = model_prob * decimal_odds - 1
  - Kelly = full-Kelly fraction capped for safety
"""

from app.models.models import Match, MatchStatus, Prediction, Odds

OUTCOMES = ("home", "draw", "away")
MIN_EV = 0.05        # default value-bet bar: +5% EV
MAX_Kelly_FRACTION = 0.20  # full Kelly cap (20% of bankroll)
SHARP_PREFERENCE = ("pinnacle", "bet365")
LONGSHOT_ODDS_CAP = 8.0  # headline value list ignores longshots (documented longshot bias)


def _key_for(match: Match, outcome: str) -> str:
    if outcome == "home":
        return match.home_team.name if match.home_team else "Home"
    if outcome == "away":
        return match.away_team.name if match.away_team else "Away"
    return "Draw"


def _implied_norm(odds: dict) -> dict:
    implied = {k: 1.0 / v for k, v in odds.items() if v and v > 1}
    total = sum(implied.values())
    if total <= 0:
        return {}
    return {k: v / total for k, v in implied.items()}


def _kelly(edge: float, decimal_odds: float):
    if decimal_odds <= 1:
        return 0.0
    full = edge / (decimal_odds - 1)
    return max(0.0, min(full, MAX_Kelly_FRACTION))


def compute_outcome_picks(match: Match, pred: Prediction, odds_rows: list[Odds], min_ev=MIN_EV) -> list[dict]:
    best: dict[str, dict] = {}  # outcome -> {"odds","bookmaker"}
    for row in odds_rows:
        for outcome, col in zip(OUTCOMES, ("home_win", "draw", "away_win")):
            price = getattr(row, col)
            if not price or price <= 1:
                continue
            cur = best.get(outcome)
            if cur is None or price > cur["odds"]:
                best[outcome] = {"odds": price, "bookmaker": row.bookmaker}

    # margin-removed implied probs across the full 1X2 set
    implied = _implied_norm({o: b["odds"] for o, b in best.items()})

    picks = []
    for outcome in OUTCOMES:
        b = best.get(outcome)
        col = {"home": "home_win_prob", "draw": "draw_prob", "away": "away_win_prob"}[outcome]
        model_prob = getattr(pred, col)
        picks.append(
            _build_pick(
                outcome, _key_for(match, outcome), model_prob, b, min_ev,
                implied_prob=implied.get(outcome),
            )
        )
    return picks


def _build_pick(outcome: str, team: str, model_prob: float, best: dict | None, min_ev: float,
                implied_prob: float | None = None) -> dict:
    if best is None:
        return {"outcome": outcome, "team": team, "available": False, "value": False}
    odds = best["odds"]
    implied_prob = implied_prob if implied_prob is not None else 1.0 / odds
    ev = model_prob * odds - 1
    edge = model_prob - implied_prob
    return {
        "outcome": outcome,
        "team": team,
        "available": True,
        "model_prob": round(model_prob, 4),
        "bookmaker": best["bookmaker"],
        "decimal_odds": odds,
        "implied_prob": round(implied_prob, 4),
        "fair_odds": round(1.0 / model_prob, 2) if model_prob > 0 else None,
        "edge": round(edge, 4),
        "ev_percent": round(ev * 100, 1),
        "kelly_fraction": round(_kelly(edge, odds), 4),
        "value": ev >= min_ev,
    }


def compute_over_under(match: Match, pred: Prediction, odds_rows: list[Odds], min_ev=MIN_EV) -> dict | None:
    if pred.over_2_5_prob is None:
        return None
    best_over = best_under = None
    for row in odds_rows:
        if row.over_2_5 and (best_over is None or row.over_2_5 > best_over[0]):
            best_over = (row.over_2_5, row.bookmaker)
        if row.under_2_5 and (best_under is None or row.under_2_5 > best_under[0]):
            best_under = (row.under_2_5, row.bookmaker)

    # margin-removed implied across the two-way market (over/under pair)
    raw = {}
    if best_over:
        raw["over"] = best_over[0]
    if best_under:
        raw["under"] = best_under[0]
    implied = _implied_norm(raw)

    def side(prob, pr):
        if not pr:
            return None
        odds, bm = pr
        ev = prob * odds - 1
        imp = implied.get("over" if pr is best_over else "under")
        edge = prob - (imp if imp is not None else 1 / odds)
        return {
            "line": 2.5, "prob": round(prob, 4), "bookmaker": bm,
            "decimal_odds": odds, "implied_prob": round(imp, 4) if imp is not None else None,
            "ev_percent": round(ev * 100, 1),
            "kelly_fraction": round(_kelly(edge, odds), 4),
            "value": ev >= min_ev,
        }
    return {"over": side(pred.over_2_5_prob, best_over),
            "under": side(pred.under_2_5_prob, best_under)}


def value_for_match(match: Match, db) -> dict:
    pred = db.query(Prediction).filter(Prediction.match_id == match.id).first()
    odds_rows = db.query(Odds).filter(Odds.match_id == match.id).all()
    if pred is None:
        return {"match_id": match.id, "error": "no stored prediction; run precompute_predictions.py"}
    picks = compute_outcome_picks(match, pred, odds_rows)
    positive = [p for p in picks if p.get("value")]
    best_pick = max(positive, key=lambda p: p["ev_percent"]) if positive else None
    return {
        "match_id": match.id,
        "home_team": match.home_team.name if match.home_team else None,
        "away_team": match.away_team.name if match.away_team else None,
        "date": match.date.isoformat(),
        "picks": picks,
        "best_pick": best_pick,
        "over_under": compute_over_under(match, pred, odds_rows),
    }


def find_value_bets(db, min_ev=MIN_EV, limit=20) -> list[dict]:
    scheduled = (
        db.query(Match)
        .filter(Match.status == MatchStatus.SCHEDULED)
        .order_by(Match.date.asc())
        .limit(limit)
        .all()
    )
    results = []
    for match in scheduled:
        v = value_for_match(match, db)
        positive = [p for p in v.get("picks", []) if p.get("value")]
        ou = v.get("over_under") or {}
        for s in ("over", "under"):
            side = ou.get(s)
            if side and side.get("value"):
                positive.append({"outcome": f"over/under {side['line']} ({s})",
                                 "team": f"{v['home_team']} vs {v['away_team']}",
                                 "bookmaker": side["bookmaker"],
                                 "decimal_odds": side["decimal_odds"],
                                 "ev_percent": side["ev_percent"],
                                 "value": True})
                best_pick = v.get("best_pick") or positive[-1]
        # only reliable price ranges in the headline list (longshot bias)
        realistic = [p for p in positive
                     if 1.0 < p.get("decimal_odds", 1) <= LONGSHOT_ODDS_CAP]
        if realistic:
            top = max(realistic, key=lambda p: p.get("ev_percent", 0))
            results.append({
                "match_id": match.id,
                "home_team": v["home_team"],
                "away_team": v["away_team"],
                "date": v["date"],
                "outcome": top.get("outcome"),
                "team": top.get("team"),
                "bookmaker": top.get("bookmaker"),
                "decimal_odds": top.get("decimal_odds"),
                "ev_percent": top.get("ev_percent"),
            })
    return results