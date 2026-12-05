from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import matches, odds, standings, predictions, values, teams, fixtures

app = FastAPI(
    title="Foot Analytics API",
    description="EPL match analysis, odds comparison, and model predictions",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(matches.router)
app.include_router(fixtures.router)
app.include_router(odds.router)
app.include_router(standings.router)
app.include_router(predictions.router)
app.include_router(values.router)
app.include_router(teams.router)


@app.get("/health")
def health():
    return {"status": "ok"}
