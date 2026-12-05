from pydantic import BaseModel
from datetime import date, datetime
from typing import Optional, List


class TeamBase(BaseModel):
    id: int
    name: str
    short_name: Optional[str] = None
    elo_rating: Optional[float] = None

    class Config:
        from_attributes = True


class OddsOut(BaseModel):
    id: int
    bookmaker: str
    home_win: Optional[float]
    draw: Optional[float]
    away_win: Optional[float]
    over_2_5: Optional[float]
    under_2_5: Optional[float]
    timestamp: datetime

    class Config:
        from_attributes = True


class PredictionOut(BaseModel):
    id: int
    home_win_prob: float
    draw_prob: float
    away_win_prob: float
    over_2_5_prob: Optional[float]
    under_2_5_prob: Optional[float]
    expected_home_goals: Optional[float]
    expected_away_goals: Optional[float]
    confidence_score: Optional[float]
    model_version: Optional[str]
    generated_at: datetime

    class Config:
        from_attributes = True


class MatchOut(BaseModel):
    id: int
    season: str
    matchday: Optional[int]
    date: date
    time: Optional[str]
    home_team_id: int
    away_team_id: int
    home_goals: Optional[int]
    away_goals: Optional[int]
    status: str
    home_team: Optional[TeamBase]
    away_team: Optional[TeamBase]

    class Config:
        from_attributes = True


class MatchDetail(MatchOut):
    odds: List[OddsOut]
    predictions: List[PredictionOut]


class MatchList(BaseModel):
    matches: List[MatchOut]
    total: int


class MatchPrediction(MatchOut):
    prediction: Optional[PredictionOut] = None


# ---------------------------------------------------------------------------
# Fixtures hub (day-grouped fixtures + results for one season)
# ---------------------------------------------------------------------------


class FixtureTeam(BaseModel):
    id: int
    name: str
    short_name: Optional[str] = None


class FixturePrediction(BaseModel):
    home_win: float
    draw: float
    away_win: float
    over_2_5: Optional[float] = None
    under_2_5: Optional[float] = None
    expected_home_goals: Optional[float] = None
    expected_away_goals: Optional[float] = None
    confidence: Optional[float] = None
    model_version: Optional[str] = None
    generated_at: Optional[datetime] = None


class FixtureOdds(BaseModel):
    home_win: Optional[float] = None
    draw: Optional[float] = None
    away_win: Optional[float] = None
    over_2_5: Optional[float] = None
    under_2_5: Optional[float] = None


class FixtureOut(BaseModel):
    id: int
    season: str
    matchday: Optional[int] = None
    date: date
    time: Optional[str] = None
    status: str
    home_goals: Optional[int] = None
    away_goals: Optional[int] = None
    home_team: Optional[FixtureTeam] = None
    away_team: Optional[FixtureTeam] = None
    prediction: Optional[FixturePrediction] = None
    odds: Optional[FixtureOdds] = None


class FixturesResponse(BaseModel):
    season: str
    total: int
    matches: List[FixtureOut]


class SeasonInfo(BaseModel):
    season: str
    matches: int
    current: bool


class SeasonsResponse(BaseModel):
    current: Optional[str] = None
    seasons: List[SeasonInfo]


class StandingsRow(BaseModel):
    position: int
    team_id: int
    team_name: str
    played: int
    won: int
    drawn: int
    lost: int
    goals_for: int
    goals_against: int
    goal_difference: int
    points: int


class Standings(BaseModel):
    season: str
    rows: List[StandingsRow]
