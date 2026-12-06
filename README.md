# Foot Analytics

EPL match analysis app: Poisson model predictions, cross-bookmaker odds
comparison, team analytics, standings, and an EV/Kelly **value-bet engine**
(model vs best live price).

- **Frontend** — Next.js (App Router), dev server on `http://localhost:3000`
- **Backend** — FastAPI, on `http://localhost:8000`
- **DB** — PostgreSQL 16 (Docker)
- **Model** — Maximum-likelihood Poisson goal model (Dixon-Coles option),
  walk-forward backtested across 33 seasons / 4,560 held-out matches.
  See `DESIGN.md` for the honest results and the model R&D verdict.

## Screenshots

![Landing page hero](ss/1.png)
![Season accuracy and fixtures](ss/2.png)
![Model pick card](ss/3.png)
![Landing page](ss/4.png)

## Prerequisites

- Python 3.12 (venv with the project's installed packages — the repo has been
  run with a local `.venv` in `backend/`)
- Node.js 20+
- Docker (only for PostgreSQL)
- A `.env` at the **repo root** with:

```env
DATABASE_URL=postgresql+psycopg2://foot:foot@localhost:5432/foot
ODDS_API_KEY=your_the_odds_api_key
# for public hosting, set your frontend origin (comma-separated)
# CORS_ORIGINS=https://your-domain.com
```

## Run it locally

### 1. Start Postgres

```bash
docker compose up -d db
```

### 2. Start the backend

```bash
cd backend
.venv/Scripts/activate          # Windows; activate elsewhere on Linux/mac
uvicorn app.main:app --port 8000
```

Confirm: `curl http://localhost:8000/health` → `{"status":"ok"}`.

Note: the backend does **not** run with `--reload` here; after changing backend
code, restart the uvicorn process.

### 3. Load data & generate predictions (first run, or to refresh)

```bash
cd backend
.venv/Scripts/python scripts/etl_historical.py          # loads 33 seasons of results + closing odds (idempotent)
.venv/Scripts/python scripts/run_schedule.py --once     # syncs live fixtures/odds + precomputes predictions
```

This fetches the current EPL round from The Odds API (fixtures + h2h/totals
odds from ~20 bookmakers) and writes model predictions for every scheduled
fixture. `run_schedule.py` without `--once` runs as a daemon that repeats
every 3 hours.

### 4. Start the frontend

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**.

## What you can look at

| Page | URL | Content |
|------|-----|---------|
| Dashboard | `/` | Upcoming fixtures, recent results, today's value bets |
| Match | `/matches/{id}` | Prediction bar + confidence, live/closing odds with best-price + margin, O/U 2.5, team stats, value check |
| Team | `/teams/{id}` | Current-season record, position, form, home/away splits, recent results, upcoming fixtures |
| Standings | `/standings` | Current-season league table |

All stats are current-season only (latest season with finished results);
the season auto-advances once the new one kicks off.

## API reference (localhost:8000)

| Endpoint | Description |
|----------|-------------|
| `GET /matches?upcoming=true|false&limit=` | Lists |
| `GET /matches/{id}` | Match + odds + stored prediction |
| `GET /matches/{id}/analysis` | Live prediction + team stats |
| `GET /matches/{id}/value` | Value picks (1X2 + O/U 2.5) for a scheduled match |
| `GET /values/today` | Today's positive-EV bets ranked by EV |
| `GET /standings/current` | Current-season league table (auto-detected) |
| `GET /teams/{id}` | Team profile (current season) |

## Host it publicly

The free, realistic setup: **Vercel** (frontend) + **Render/Fly/Railway** (backend, free tier may sleep) + **Neon/Supabase** (free Postgres). Predictions stored in the DB keep the UI working even if the backend sleeps; the sync job is the part that won't stay reliably free.

1. Create a managed Postgres DB and set `DATABASE_URL` (use the `postgresql+psycopg2://...` form).
2. Deploy `backend/` as a web service (Docker or Python). Set envs: `DATABASE_URL`, `ODDS_API_KEY` (optional), `CORS_ORIGINS=https://<your-frontend-domain>`. Health check: `/health`.
3. Deploy `frontend/` on Vercel (root `frontend/`). Set `NEXT_PUBLIC_API_URL=https://<your-backend-domain>` (or leave empty and set `API_ORIGIN` when self-hosting with the rewrite). 
4. One-time data load against the hosted DB (from `backend/`): `python scripts/etl_historical.py` then `python scripts/run_schedule.py --once`.
5. (Optional) run `python scripts/run_schedule.py` as a worker/cron to refresh fixtures + predictions.

`docker-compose.yml` also runs the whole stack (db + backend + frontend + sync) on a single VPS.

## Project layout

```
backend/
  app/
    core/           config (root .env loading), team-name mapping
    models/         SQLAlchemy models
    routers/        matches, odds, standings, predictions, values, teams
    services/       predictor (Poisson fit), stats, value engine, standings
  ml/
    poisson_model.py    Poisson / Dixon-Coles model
    data_loader.py      finished-matches loader (no leakage)
    backtest.py         parameterized walk-forward backtest
    grid_search.py      hyperparameter sweep
    xgboost_benchmark.py
    results/            backtest_results.json, calibration.json, bt_baseline.json
  scripts/
    etl_historical.py   load 33 seasons
    sync_live.py        The Odds API → scheduled matches + odds
    precompute_predictions.py
    run_schedule.py     daemon: sync + precompute every 3h
frontend/
  src/app/            pages: /, /standings, /matches/[id], /teams/[id]
  src/components/     MatchCard, OddsComparison, ValueCard, ConfidenceGauge, TeamStatsPanel
  src/lib/            api.ts (API client), types.ts, seasons.ts
```