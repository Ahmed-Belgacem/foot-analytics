# Foot Analytics — Project Design & Interview Q&A

## 1. Overview

Foot Analytics is a web application that helps English Premier League (EPL) sports bettors make more informed decisions. It combines a **statistical goal model** that predicts the probability of each match outcome (home win / draw / away win) with **supporting team statistics** (form, win rates, goals scored/conceded) and a **cross-bookmaker odds comparison**. The user clicks a match and sees: the model's 1X2 prediction with a confidence score, expected goals, over/under 2.5 probability, odds from multiple bookmakers, and detailed team-level stats.

**Scope:** EPL only, 1X2 predictions as the MVP.

---

## 2. Architecture

```
┌─────────────────────┐      ┌──────────────────────┐
│  Next.js Frontend   │ ───> │  FastAPI Backend      │
│  (React / SSR)      │  HTTP│  (Python)             │
└─────────────────────┘      │                       │
                             │  ┌────────────────┐   │
                             │  │ Services       │   │
                             │  │ · predictor    │   │
                             │  │ · stats        │   │
                             │  └────────────────┘   │
                             └──────────┬────────────┘
                                        │ SQLAlchemy
                                        ▼
                              ┌──────────────────────┐
                              │  PostgreSQL           │
                              │  (teams, matches,     │
                              │   odds, predictions)  │
                              └──────────────────────┘
```

- **Frontend:** Next.js 16 (App Router, React 19, Tailwind CSS 4). Server-side rendering for match pages (good for load speed & SEO).
- **Backend:** FastAPI (Python 3.12). SQLAlchemy ORM. Serves REST endpoints.
- **Database:** PostgreSQL 16 (Docker).
- **Modeling/ML:** Python — pandas, scikit-learn, scipy, a custom Poisson goal model.

The Next.js dev server proxies `/api/*` to the FastAPI backend on port 8000, so the whole app runs on one origin in development.

---

## 3. Data Sources & How Data Is Treated

### Where the historical data came from
- **Primary source:** [football-data.co.uk](https://www.football-data.co.uk/), a long-running free provider of EPL results and *historical betting odds* (opening & closing lines for every bookmaker).
- We ingest it via the `premier-league-data` package (a GitHub mirror of football-data.co.uk's data), which ships clean CSV/Parquet with **every bookmaker's odds intact** — crucial for benchmarking our model against real closing lines.

### What we loaded
- **4 seasons**: 2021-22, 2022-23, 2023-24, 2024-25
- **1,520 matches**, **26 distinct EPL teams**
- **6,080 odds rows** — closing 1X2 and over/under 2.5 for 4 books: Pinnacle, bet365, market_max, market_avg

### Data treatment / ETL
1. **Load** the raw Parquet/CSV into PostgreSQL via a Python ETL script (`etl_historical.py`).
2. **Normalize** team names (e.g. "Man City", "Nott'M Forest") so a team is one stable identity across seasons.
3. **Deduplicate** — idempotent load (skip matches already present by date + teams).
4. **Store** in a clean relational schema: `teams`, `matches`, `odds`, `predictions`, `lineups`, `match_stats`.

### Data caveats (honest)
- The current source contains **results + odds but no xG (expected goals)**. The model currently uses **actual goals** as the basis (per the project's staged plan). xG (from Understat/FBref via `soccerdata`) is a planned enhancement because it strips out finishing luck and is a stronger predictor.
- **Key-player stats** (top scorers, assists, clean sheets) require a separate player-level data source and are deliberately deferred — we keep the numbers we show sourced and reproducible.

---

## 4. Prediction Model — How It Works

### Model choice: Poisson goal model
We model the **number of goals each team scores** as a Poisson-distributed random variable — a classic, well-understood approach in sports analytics (Dixon-Coles style).

For a match `home vs away`:
```
log(lambda_home) = league_avg + attack[home] - defence[away] + home_advantage
log(lambda_away) = league_avg + attack[away] - defence[home] - home_advantage
```
where `attack`/`defence` are per-team parameters and `home_advantage` captures the well-documented EPL home edge (~59% of goals-scored value goes to the home side).

### Training method
- **Maximum-likelihood fit** via `scipy.optimize` (L-BFGS-B) on the negative Poisson log-likelihood.
- **L2 (Ridge) regularization** on attack/defence to avoid overfitting teams with few matches.
- **Time-decay weighting**: more recent matches contribute more to the fit, so a team's current form is weighted over stale historical strength.
- Handle **newly promoted teams** gracefully (neutral league-average strength).

### Deriving 1X2 probabilities
From the two independent Poisson distributions, we sum the joint probability of every scoreline:
- P(home win) = Σ over all (home_goals > away_goals)
- P(draw) = Σ over all (home_goals = away_goals)
- P(away win) = Σ over all (home_goals < away_goals)

Because O/U 2.5 comes from the **same** expected-goals parameters, the over/under and 1X2 predictions are **internally consistent** by construction.

### Confidence score
Defined as `1 - normalized_entropy` of the 1X2 probability distribution:
- A near-uniform prediction (e.g. 33/33/33) → low confidence (0).
- A lopsided prediction (e.g. 80/12/8) → high confidence (near 100).

This is a principled measure of how "decided" the model is — not an overclaim about profitability.

---

## 5. Backtesting & Evaluation

We validate the model with **walk-forward validation** (expanding window): at each step, train on all seasons strictly before the test season, then predict the unseen test season. This mimics real production use (predicting the future).

- Fold 1: train 2021-22 + 2022-23 → test 2023-24
- Fold 2: train 2021-22..2023-24 → test 2024-25

### Metrics we track
| Metric | What it measures |
|--------|------------------|
| **Log-loss** | Calibration of predicted probabilities (lower is better) |
| **Brier score** | Mean squared error of probabilities vs outcome (lower is better) |
| **Accuracy** | Fraction of matches where the most-likely outcome was correct |
| **Calibration curve** | Actual win rate per predicted-probability bucket |

### Results (2 held-out seasons, 760 matches)
| Model | Log-loss | Brier | Accuracy |
|-------|----------|-------|----------|
| **Our Poisson model** | 0.977 | 0.582 | 53.8% |
| **Pinnacle closing odds** (benchmark) | 0.933 | 0.550 | 57.5% |
| **market_max closing odds** (benchmark) | 0.933 | 0.551 | 57.4% |

### Honest interpretation
Our model is **well-calibrated and informative, but does not beat the closing line**. This is expected and is exactly what the backtest is designed to reveal before shipping anything. The product's value is **transparent, structured analysis** (probability + reasons + odds comparison) — not a claim that we outperform bookmakers. We treat "beating the closing line" as a hard benchmark for iterative improvement (more features, xG, more seasons), not a near-term promise.

---

## 6. Key API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /matches?upcoming=true` | Upcoming (or recent) matches |
| `GET /matches/{id}` | Match detail + odds + stored predictions |
| `GET /matches/{id}/analysis` | Full analysis: model prediction + team stats |
| `GET /standings?season=2023-24` | League table computed from results |
| `GET /predictions` | All matches with predictions |

---

## 7. UI — What the User Sees

- **Dashboard**: grid of upcoming fixtures; click a match.
- **Match detail page**:
  1. **Model Prediction card** — 1X2 probability bar, expected goals, O/U 2.5, and an animated **confidence gauge**.
  2. **Odds comparison table** — the same match's 1X2 across bookmakers (Pinnacle, bet365, market avg/max).
  3. **Team analysis cards** — per team: last 5 / last 10 form (W/D/L streaks), win rate (overall / home / away), goals scored & conceded per game.

---

## 8. Interview / Recruitment Q&A

### Getting the data
**Q: How did you get the data?**
A: From football-data.co.uk, a well-established free source, ingested via the `premier-league-data` pip package (a clean GitHub mirror). That package has the unique advantage of preserving **every bookmaker's historical odds**, including closing lines — which most public datasets drop. We load it into Postgres with an idempotent ETL that normalizes team names and deduplicates.

**Q: How does the data get treated / cleaned?**
A: Team names are normalized to a single identity per club, the load is idempotent (dedup by date + teams), and data is stored in a normalized relational schema. Only finished matches with valid scores enter the model training set.

### Model & training
**Q: What is the training method?**
A: Maximum-likelihood Poisson regression with L2 regularization and time-decay weighting, fitted with scipy's L-BFGS-B optimizer. Per-team attack/defence strengths plus a home-advantage parameter.

**Q: Why a Poisson model instead of a neural network / XGBoost?**
A: Football goal counts are small integers well modelled by a Poisson distribution. A Poisson model gives **interpretable parameters** (attack/defence strength), needs modest data, and produces internally consistent 1X2 + over/under probabilities from one set of expected goals. It's the right baseline before reaching for more complex/flexible models. XGBoost on engineered features is a natural next iteration.

**Q: Which metrics is the model focused on?**
A: Log-loss and Brier score (probability calibration, not just classification accuracy), plus a calibration curve. Accuracy is reported but is secondary because a betting tool needs well-calibrated probabilities, not just a "correct pick" rate.

### Evaluation
**Q: How do you evaluate — is the model profitable?**
A: Walk-forward backtest on held-out seasons. It produced log-loss 0.977 vs the bookmaker closing line's 0.933 — i.e. we are calibrated and informative but do not beat the closing line. We are honest that the product's value is structured analysis, and we treat beating closing as a benchmark for future iteration, not a delivered promise.

**Q: How do you avoid data leakage?**
A: All team statistics shown on a match page are computed strictly from matches **before** that match's date. The walk-forward backtest trains only on prior seasons. Time-decay weighting also ensures recent form dominates without using future information.

### Engineering
**Q: What's the stack?**
A: Next.js (React, App Router) frontend, FastAPI (Python) backend, PostgreSQL 16, Docker. Modeling in Python with pandas, scipy, scikit-learn.

**Q: How would you scale this to more leagues / markets?**
A: The model is league-agnostic (per-team attack/defence + home advantage), so adding leagues is mostly a data-acquisition problem. Over/under 2.5 already falls out of the same Poisson parameters for free. Corners/BTTS would need new data and separate parameterizations.

---

## 9. Roadmap

- [x] Phase 1: Data foundation (4 seasons loaded, relational schema)
- [x] Phase 2: Poisson model + walk-forward backtest + stats service
- [x] Phase 3 (partial): analysis API + Next.js frontend
- [ ] Live fixtures/odds (The Odds API) + daily prediction job
- [ ] xG features (Understat/FBref) to strengthen the model
- [ ] LLM-generated match summaries (on top of the model, never replacing it)
- [ ] Key-player stats (separate player-data source)
- [ ] Expand to O/U 2.5 UI, then other leagues
