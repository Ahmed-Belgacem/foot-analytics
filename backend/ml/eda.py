"""EDA on the loaded EPL data (goals-based).
Run: python -m ml.eda
Outputs textual summaries + saves plots to ml/results/.
"""

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from ml.data_loader import load_matches, load_closing_odds, implied_prob_from_decimal


def main():
    df = load_matches(["2021-22", "2022-23", "2023-24", "2024-25"])
    print(f"Total matches: {len(df)}")
    print(f"Seasons: {df['season'].unique().tolist()}")
    print(f"Date range: {df['date'].min().date()} -> {df['date'].max().date()}")
    print()

    # Home advantage
    print("=== Home advantage ===")
    print(f"Avg home goals: {df['home_goals'].mean():.3f}")
    print(f"Avg away goals: {df['away_goals'].mean():.3f}")
    print(f"Home win %: {(df['result']=='H').mean()*100:.1f}")
    print(f"Draw %:      {(df['result']=='D').mean()*100:.1f}")
    print(f"Away win %:  {(df['result']=='A').mean()*100:.1f}")
    print()

    # Goals distribution
    print("=== Goals distribution ===")
    print(f"Avg total goals/match: {df['total_goals'].mean():.3f}")
    print(f"Std total goals: {df['total_goals'].std():.3f}")
    print(f"Matches over 2.5: {(df['total_goals']>2.5).mean()*100:.1f}%")
    print()

    # Per-team season averages
    print("=== Per-team avg goals (last season sample) ===")
    last = df[df["season"] == "2024-25"]
    team_goals_home = last.groupby("home_team")["home_goals"].mean().sort_values(ascending=False)
    team_goals_away = last.groupby("away_team")["away_goals"].mean().sort_values(ascending=False)
    print("Top 5 avg home goals:")
    print(team_goals_home.head(5).to_string())
    print("Top 5 avg away goals:")
    print(team_goals_away.head(5).to_string())
    print()

    # Odds calibration sanity check (using pinnacle closing odds)
    print("=== Closing odds calibration (Pinnacle, all seasons) ===")
    odds = load_closing_odds(["pinnacle"])
    merged = df.merge(odds[["match_id", "home_win", "draw", "away_win"]], on="match_id", how="inner")
    merged = merged.dropna(subset=["home_win", "draw", "away_win"])
    if len(merged):
        merged["imp_home"] = merged["home_win"].apply(implied_prob_from_decimal)
        merged["imp_draw"] = merged["draw"].apply(implied_prob_from_decimal)
        merged["imp_away"] = merged["away_win"].apply(implied_prob_from_decimal)
        actual_home = (merged["result"] == "H").mean()
        actual_draw = (merged["result"] == "D").mean()
        actual_away = (merged["result"] == "A").mean()
        print(f"N matches with pinnacle odds: {len(merged)}")
        print(f"Avg implied  H/D/A: {merged['imp_home'].mean():.3f} / {merged['imp_draw'].mean():.3f} / {merged['imp_away'].mean():.3f}")
        print(f"Actual       H/D/A: {actual_home:.3f} / {actual_draw:.3f} / {actual_away:.3f}")

    # Plots
    fig, axes = plt.subplots(1, 2, figsize=(12, 4))
    sns.histplot(df["total_goals"], bins=range(0, 12), discrete=True, ax=axes[0])
    axes[0].set_title("Total goals per match distribution")
    sns.histplot(df["home_goals"], bins=range(0, 9), discrete=True, color="tab:blue", label="Home", alpha=0.6, ax=axes[1])
    sns.histplot(df["away_goals"], bins=range(0, 9), discrete=True, color="tab:orange", label="Away", alpha=0.6, ax=axes[1])
    axes[1].set_title("Goals by venue")
    axes[1].legend()
    plt.tight_layout()
    plt.savefig("ml/results/eda_goals.png", dpi=120)
    print("\nSaved plot -> ml/results/eda_goals.png")


if __name__ == "__main__":
    main()