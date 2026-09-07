"""Grid search over Poisson/Dixon-Coles hyperparameters using the walk-forward
backtest. Reuses backtest.py internals; loads data once, loops configs.

Usage:
    python ml/grid_search.py
"""

import os
import sys

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches, load_closing_odds
from ml.backtest import run_fold, metrics, benchmark_from_odds, DEFAULT_SEASONS

if __name__ == "__main__":
    SEASONS = DEFAULT_SEASONS
    all_matches = load_matches(SEASONS)
    all_odds = load_closing_odds(["pinnacle"])

    configs = []
    for reg in (0.05, 0.2, 0.5, 1.0):
        for decay in (300.0, 800.0, 2000.0):
            configs.append({"reg": reg, "decay": decay, "dc": False})
    configs.append({"reg": 0.2, "decay": 800.0, "dc": True})
    configs.append({"reg": 0.5, "decay": 2000.0, "dc": True})

    print(f"grid: {len(configs)} configs, seasons {SEASONS[0]}..{SEASONS[-1]}")

    rows = []
    for cfg in configs:
        preds_all = []
        for i in range(2, len(SEASONS)):
            preds = run_fold(SEASONS[:i], SEASONS[i], all_matches,
                             decay_days=cfg["decay"], reg=cfg["reg"], dc=cfg["dc"])
            preds_all.append(preds)
        df = pd.concat(preds_all, ignore_index=True)
        m = metrics(df, "home_win", "draw", "away_win")

        bench = benchmark_from_odds(df["match_id"].tolist(), all_odds, "pinnacle")
        merged = df.merge(bench, on="match_id", how="inner")
        bm = metrics(merged, "imp_home", "imp_draw", "imp_away")

        gap = m["log_loss"] - bm["log_loss"]
        rows.append({**cfg, "ll": m["log_loss"], "brier": m["brier"],
                     "acc": m["accuracy"], "pin_ll": bm["log_loss"], "gap": gap})
        tag = "dc " if cfg["dc"] else "    "
        print(f"[{tag}] reg={cfg['reg']:<5} decay={cfg['decay']:<6} ll={m['log_loss']:.4f} "
              f"brier={m['brier']:.4f} acc={m['accuracy']*100:.1f}% pin_ll={bm['log_loss']:.4f} gap={gap:+.4f}",
              flush=True)

    res = pd.DataFrame(rows).sort_values("ll")
    print("\n=== sorted by model log-loss ===")
    print(res.to_string(index=False))