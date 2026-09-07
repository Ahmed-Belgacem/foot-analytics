"""XGBoost benchmark: 1X2 prediction from rolling form features.

Features (all computed strictly before each match's date - no leakage):
  - home/away team: points per game, goals for/against per game over last K matches
    (weighted toward recent games) + season-level PPG
  - For each candidate match the features encode both teams' recent results.

Trained per fold on all matches before the test season, scored on the test
season. Compared against the Poisson model and the Pinnacle closing line.
"""

import os
import sys

import numpy as np
import pandas as pd
import xgboost as xgb

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from ml.data_loader import load_matches, load_closing_odds
from ml.backtest import metrics, benchmark_from_odds, DEFAULT_SEASONS, log_loss_row, brier_row

K_WINDOW = 8


def rolling_form(df: pd.DataFrame) -> pd.DataFrame:
    """Attach to each match the features for home/away teams computed from
    matches strictly before it. df is sorted by date."""
    df = df.copy()
    g = df.groupby("home_team", group_keys=False)
    # accumulate per-team rolling stats over time
    teams = sorted(set(df["home_team"]) | set(df["away_team"]))
    team_stats: dict[str, pd.DataFrame] = {t: pd.DataFrame() for t in teams}

    feats = []
    result_map = {"H": 1.0, "D": 0.5, "A": 0.0}

    def team_feature(team, this_date, current, is_home):
        s = current[team]
        if s.empty:
            return [0.5, 0, 0, 0, 0, 0.0]  # neutral defaults
        # use all matches before this date (s is already ordered, and this match
        # is appended only after computing its own features)
        recent = s[s["date"] < np.datetime64(this_date)].tail(K_WINDOW)
        if recent.empty:
            return [0.5, 0, 0, 0, 0, 0.0]
        pts = recent["result_pts"].mean()
        gf = recent["home_goals"].mean() if is_home else recent["away_goals"].mean()
        ga = recent["away_goals"].mean() if is_home else recent["home_goals"].mean()
        n = len(recent)
        wins = (recent["result_pts"] == 1.0).sum()
        return [pts, gf, ga, n, wins / n, 0.0]

    for _, row in df.sort_values("date").iterrows():
        h = team_feature(row["home_team"], row["date"], team_stats, is_home=True)
        a = team_feature(row["away_team"], row["date"], team_stats, is_home=False)
        feats.append(h + a)
        # now append this match to the team histories for future matches
        pts_home = result_map[row["result"]]
        pts_away = result_map[row["result"]]
        for team, is_home, pts in ((row["home_team"], True, pts_home), (row["away_team"], False, pts_away)):
            rec = pd.DataFrame([{
                "date": row["date"], "result_pts": pts,
                "home_goals": row["home_goals"] if is_home else row["away_goals"],
                "away_goals": row["away_goals"] if is_home else row["home_goals"],
            }])
            team_stats[team] = pd.concat([team_stats[team], rec], ignore_index=True)

    feats = np.array(feats)
    df["h_ppg"], df["h_gf"], df["h_ga"], df["h_n"], df["h_wr"], df["unused_h"] = feats[:, :6].T
    df["a_ppg"], df["a_gf"], df["a_ga"], df["a_n"], df["a_wr"], df["unused_a"] = feats[:, 6:].T
    return df


FEATURE_COLS = ["h_ppg", "h_gf", "h_ga", "h_n", "h_wr", "a_ppg", "a_gf", "a_ga", "a_n", "a_wr"]


def train_fold(train: pd.DataFrame, test: pd.DataFrame):
    X = train[FEATURE_COLS].to_numpy()
    y = train["result"].map({"H": 0, "D": 1, "A": 2}).to_numpy()
    clf = xgb.XGBClassifier(
        n_estimators=300, max_depth=3, learning_rate=0.08, subsample=0.8,
        colsample_bytree=0.8, objective="multi:softprob", num_class=3,
        eval_metric="mlogloss", tree_method="hist", n_jobs=4,
    )
    clf.fit(X, y)
    probs = clf.predict_proba(test[FEATURE_COLS].to_numpy())
    return probs  # shape (n, 3): H, D, A


def main():
    seasons = DEFAULT_SEASONS
    df = load_matches(seasons)
    df = df.sort_values("date").reset_index(drop=True)
    df = rolling_form(df)

    all_odds = load_closing_odds(["pinnacle"])
    preds_all = []
    for i in range(2, len(seasons)):
        train = df[df["season"].isin(seasons[:i])]
        test = df[df["season"] == seasons[i]]
        # require at least K_WINDOW history
        test = test[test["h_n"] >= K_WINDOW // 2]
        probs = train_fold(train, test)
        sub = pd.DataFrame({
            "match_id": test["match_id"].to_numpy(),
            "true_result": test["result"].to_numpy(),
            "home_win": probs[:, 0],
            "draw": probs[:, 1],
            "away_win": probs[:, 2],
        })
        m = metrics(sub, "home_win", "draw", "away_win")
        bench = benchmark_from_odds(sub["match_id"].tolist(), all_odds, "pinnacle")
        merged = sub.merge(bench, on="match_id", how="inner")
        bm = metrics(merged, "imp_home", "imp_draw", "imp_away")
        print(f"\n=== Fold {seasons[i]} (n={m['n']}) ===")
        print(f"  xgb:    ll={m['log_loss']:.4f} brier={m['brier']:.4f} acc={m['accuracy']*100:.1f}%")
        print(f"  pinn:   ll={bm['log_loss']:.4f} brier={bm['brier']:.4f} acc={bm['accuracy']*100:.1f}% (n={bm['n']})")
        preds_all.append(sub)

    all_df = pd.concat(preds_all, ignore_index=True)
    agg = metrics(all_df, "home_win", "draw", "away_win")
    bench = benchmark_from_odds(all_df["match_id"].tolist(), all_odds, "pinnacle")
    merged = all_df.merge(bench, on="match_id", how="inner")
    bm = metrics(merged, "imp_home", "imp_draw", "imp_away")
    print("\n=== Overall XGBoost ===")
    print(f"  xgb : ll={agg['log_loss']:.4f} brier={agg['brier']:.4f} acc={agg['accuracy']*100:.1f}% (n={agg['n']})")
    print(f"  pinn: ll={bm['log_loss']:.4f} brier={bm['brier']:.4f} acc={bm['accuracy']*100:.1f}% (n={bm['n']})")


if __name__ == "__main__":
    main()