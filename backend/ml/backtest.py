"""Walk-forward backtest for the Poisson model.

Expanding-window scheme: at each fold, fit on all seasons strictly before the
test season, then score on the test season.

Metrics: log-loss, Brier score, accuracy, calibration (bucket the predicted
probabilities and compare to actual outcome rates).

Benchmark: the bookmaker's closing implied probabilities (Pinnacle and
market_max). We report whether our model beats/matches the closing line.
"""

import argparse
import json
import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches, load_closing_odds, implied_prob_from_decimal
from ml.poisson_model import PoissonModel

DEFAULT_SEASONS = [
    "2012-13", "2013-14", "2014-15", "2015-16", "2016-17", "2017-18", "2018-19",
    "2019-20", "2020-21", "2021-22", "2022-23", "2023-24", "2024-25", "2025-26",
]
BENCH_BOOKMAKERS = ["pinnacle", "market_max"]


def log_loss_row(true_result: str, p_home: float, p_draw: float, p_away: float) -> float:
    if true_result == "H":
        p = p_home
    elif true_result == "D":
        p = p_draw
    else:
        p = p_away
    p = min(max(p, 1e-9), 1 - 1e-9)
    return -np.log(p)


def brier_row(true_result: str, p_home: float, p_draw: float, p_away: float) -> float:
    y = {"H": 0, "D": 1, "A": 2}[true_result]
    p = [p_home, p_draw, p_away]
    return sum((p[k] - (1 if k == y else 0)) ** 2 for k in range(3))


def normalize(probs: dict) -> dict:
    total = probs["home_win"] + probs["draw"] + probs["away_win"]
    return {
        "home_win": probs["home_win"] / total,
        "draw": probs["draw"] / total,
        "away_win": probs["away_win"] / total,
        "over_2_5": probs["over_2_5"],
        "under_2_5": probs["under_2_5"],
    }


def run_fold(train_seasons: list[str], test_season: str, all_matches: pd.DataFrame,
             decay_days: float = 400.0, reg: float = 0.5, dc: bool = False) -> dict:
    train = all_matches[all_matches["season"].isin(train_seasons)]
    test = all_matches[all_matches["season"] == test_season]

    # Time-decay weights: matches older than `decay_days` count less.
    test_start = test["date"].min()
    age_days = (test_start - train["date"]).dt.days.clip(lower=0)
    weights = np.exp(-age_days / decay_days)

    model = PoissonModel(reg=reg, dc=dc)
    model.fit(train, weights=weights)

    results = []
    for _, row in test.iterrows():
        probs = normalize(model.predict_proba(row["home_team"], row["away_team"]))
        results.append(
            {
                "match_id": row["match_id"],
                "season": test_season,
                "true_result": row["result"],
                "home_win": probs["home_win"],
                "draw": probs["draw"],
                "away_win": probs["away_win"],
                "over_2_5": probs["over_2_5"],
            }
        )
    return pd.DataFrame(results)


def benchmark_from_odds(test_ids: list, odds: pd.DataFrame, bookmaker: str) -> pd.DataFrame:
    o = odds[odds["bookmaker"] == bookmaker].copy()
    o = o[o["match_id"].isin(test_ids)].dropna(subset=["home_win", "draw", "away_win"])
    o["imp_home"] = o["home_win"].apply(implied_prob_from_decimal)
    o["imp_draw"] = o["draw"].apply(implied_prob_from_decimal)
    o["imp_away"] = o["away_win"].apply(implied_prob_from_decimal)

    # Remove vig (normalize bookmaker margin out) for a fair probability estimate
    for _, row in o.iterrows():
        total = row["imp_home"] + row["imp_draw"] + row["imp_away"]
        o.loc[_, "imp_home"] = row["imp_home"] / total
        o.loc[_, "imp_draw"] = row["imp_draw"] / total
        o.loc[_, "imp_away"] = row["imp_away"] / total
    return o[["match_id", "imp_home", "imp_draw", "imp_away"]]


def metrics(df: pd.DataFrame, ph: str, pd_raw: str, pa: str, true_col: str = "true_result") -> dict:
    n = len(df)
    ll = np.mean([log_loss_row(r, row[ph], row[pd_raw], row[pa]) for r, row in zip(df[true_col], df.to_dict("records"))])
    br = np.mean([brier_row(r, row[ph], row[pd_raw], row[pa]) for r, row in zip(df[true_col], df.to_dict("records"))])
    acc = np.mean(df.apply(lambda r: {0: "H", 1: "D", 2: "A"}[int(np.argmax([r[ph], r[pd_raw], r[pa]]))] == r[true_col], axis=1))
    return {"n": n, "log_loss": float(ll), "brier": float(br), "accuracy": float(acc)}


def calibration(df: pd.DataFrame, prob_col: str, true_col: str = "true_result") -> list:
    """Binary-calibration curve on the model's most-likely outcome (favorite).

    For each match, take the predicted probability of the most likely outcome.
    Bin these into deciles; compare mean predicted probability vs the observed
    fraction of matches where the favorite was correct.
    """
    df = df.copy()
    prob_cols = {"home_win": "H", "draw": "D", "away_win": "A"}
    fav_probs = []
    fav_correct = []
    for _, r in df.iterrows():
        best = max(["home_win", "draw", "away_win"], key=lambda c: r[c])
        fav_probs.append(r[best])
        fav_correct.append(r[true_col] == prob_cols[best])
    df["fav_prob"] = fav_probs
    df["fav_correct"] = fav_correct

    bins = np.linspace(0, 1, 11)
    result = []
    for i in range(10):
        lo, hi = bins[i], bins[i + 1]
        if i == 9:
            sub = df[(df["fav_prob"] >= lo) & (df["fav_prob"] <= hi)]
        else:
            sub = df[(df["fav_prob"] >= lo) & (df["fav_prob"] < hi)]
        if len(sub) == 0:
            result.append({"bin_lo": float(lo), "bin_hi": float(hi), "n": 0, "pred_mean": None, "actual_rate": None})
        else:
            result.append(
                {
                    "bin_lo": float(lo),
                    "bin_hi": float(hi),
                    "n": int(len(sub)),
                    "pred_mean": float(sub["fav_prob"].mean()),
                    "actual_rate": float(sub["fav_correct"].mean()),
                }
            )
    return result


def main():
    parser = argparse.ArgumentParser(description="Walk-forward backtest for the Poisson/Dixon-Coles model")
    parser.add_argument("--reg", type=float, default=0.5)
    parser.add_argument("--decay", type=float, default=400.0)
    parser.add_argument("--dc", action="store_true", help="use Dixon-Coles low-score correction")
    parser.add_argument("--seasons", nargs="*", default=DEFAULT_SEASONS)
    parser.add_argument("--out", default="ml/results/backtest_results.json")
    args = parser.parse_args()

    SEASONS = args.seasons
    all_matches = load_matches(SEASONS)
    all_odds = load_closing_odds(BENCH_BOOKMAKERS)

    # Expanding window: fold for each season after the first 2
    fold_results = []
    all_preds = []
    tag = "dc" if args.dc else "poisson"

    for i in range(2, len(SEASONS)):
        train_seasons = SEASONS[:i]
        test_season = SEASONS[i]
        print(f"\n=== Fold: train {train_seasons} -> test {test_season} ===")
        preds = run_fold(train_seasons, test_season, all_matches,
                         decay_days=args.decay, reg=args.reg, dc=args.dc)
        all_preds.append(preds)

        m = metrics(preds, "home_win", "draw", "away_win")
        print(f"  Model:   log-loss {m['log_loss']:.4f} | Brier {m['brier']:.4f} | acc {m['accuracy']*100:.1f}% (n={m['n']})")

        # Benchmarks
        ids = preds["match_id"].tolist()
        for bm in BENCH_BOOKMAKERS:
            bench = benchmark_from_odds(ids, all_odds, bm)
            merged = preds.merge(bench, on="match_id", how="inner")
            if len(merged):
                bm_m = metrics(merged, "imp_home", "imp_draw", "imp_away")
                print(f"  {bm:12s}: log-loss {bm_m['log_loss']:.4f} | Brier {bm_m['brier']:.4f} | acc {bm_m['accuracy']*100:.1f}% (n={bm_m['n']})")
            else:
                print(f"  {bm:12s}: no odds data")

        fold_results.append({"test_season": test_season, **m})

    # Aggregate
    all_df = pd.concat(all_preds, ignore_index=True)
    agg = metrics(all_df, "home_win", "draw", "away_win")
    print("\n=== Overall (all test seasons combined) ===")
    print(f"  Model:   log-loss {agg['log_loss']:.4f} | Brier {agg['brier']:.4f} | acc {agg['accuracy']*100:.1f}% (n={agg['n']})")

    save = {
        "model": tag,
        "reg": args.reg,
        "decay_days": args.decay,
        "seasons": SEASONS,
        "folds": fold_results,
        "overall_model": agg,
        "benchmarks": {},
    }
    for bm in BENCH_BOOKMAKERS:
        bench = benchmark_from_odds(all_df["match_id"].tolist(), all_odds, bm)
        merged = all_df.merge(bench, on="match_id", how="inner")
        bm_m = metrics(merged, "imp_home", "imp_draw", "imp_away")
        save["benchmarks"][bm] = bm_m

    os.makedirs(os.path.dirname(args.out) or ".", exist_ok=True)
    with open(args.out, "w") as f:
        json.dump(save, f, indent=2)
    print(f"\nSaved -> {args.out}")
    print(f"Overall model log-loss {agg['log_loss']:.4f} vs pinnacle {save['benchmarks'].get('pinnacle', {}).get('log_loss', 'n/a')}")

    # Calibration output (model)
    cal = calibration(all_df, "home_win")
    with open("ml/results/calibration.json", "w") as f:
        json.dump(cal, f, indent=2)
    print("Saved -> ml/results/calibration.json")


if __name__ == "__main__":
    main()