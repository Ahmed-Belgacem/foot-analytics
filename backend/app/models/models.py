from sqlalchemy import (
    Column, Integer, String, Float, Date, DateTime, ForeignKey, JSON, Enum, Index, Boolean
)
from sqlalchemy.orm import relationship
import enum

from app.db.session import Base


class MatchStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    LIVE = "live"
    FINISHED = "finished"


class Team(Base):
    __tablename__ = "teams"

    id = Column(Integer, primary_key=True)
    name = Column(String(100), unique=True, nullable=False, index=True)
    short_name = Column(String(10))
    elo_rating = Column(Float, default=1500.0)

    home_matches = relationship("Match", foreign_keys="Match.home_team_id", back_populates="home_team")
    away_matches = relationship("Match", foreign_keys="Match.away_team_id", back_populates="away_team")


class Match(Base):
    __tablename__ = "matches"
    __table_args__ = (
        Index("ix_matches_date", "date"),
        Index("ix_matches_home_away", "home_team_id", "away_team_id"),
    )

    id = Column(Integer, primary_key=True)
    season = Column(String(9), nullable=False, index=True)
    matchday = Column(Integer)
    date = Column(Date, nullable=False)
    time = Column(String(10))
    home_team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    away_team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    home_goals = Column(Integer)
    away_goals = Column(Integer)
    status = Column(Enum(MatchStatus), default=MatchStatus.SCHEDULED)
    venue = Column(String(200))

    home_team = relationship("Team", foreign_keys=[home_team_id], back_populates="home_matches")
    away_team = relationship("Team", foreign_keys=[away_team_id], back_populates="away_matches")
    stats = relationship("MatchStats", back_populates="match", uselist=False)
    odds = relationship("Odds", back_populates="match")
    predictions = relationship("Prediction", back_populates="match")


class MatchStats(Base):
    __tablename__ = "match_stats"

    id = Column(Integer, primary_key=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    is_home = Column(Boolean, nullable=False)

    xg = Column(Float)
    xga = Column(Float)
    shots = Column(Integer)
    shots_on_target = Column(Integer)
    possession = Column(Float)
    corners = Column(Integer)
    fouls = Column(Integer)
    yellow_cards = Column(Integer)
    red_cards = Column(Integer)

    match = relationship("Match", back_populates="stats")


class Odds(Base):
    __tablename__ = "odds"
    __table_args__ = (
        Index("ix_odds_match_bookmaker", "match_id", "bookmaker"),
    )

    id = Column(Integer, primary_key=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    bookmaker = Column(String(100), nullable=False)
    home_win = Column(Float)
    draw = Column(Float)
    away_win = Column(Float)
    over_2_5 = Column(Float)
    under_2_5 = Column(Float)
    btts_yes = Column(Float)
    btts_no = Column(Float)
    timestamp = Column(DateTime, nullable=False)

    match = relationship("Match", back_populates="odds")


class Lineup(Base):
    __tablename__ = "lineups"

    id = Column(Integer, primary_key=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False, index=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False)
    formation = Column(String(10))
    players = Column(JSON)
    timestamp = Column(DateTime, nullable=False)


class Injury(Base):
    __tablename__ = "injuries"

    id = Column(Integer, primary_key=True)
    team_id = Column(Integer, ForeignKey("teams.id"), nullable=False, index=True)
    player_name = Column(String(100), nullable=False)
    player_id = Column(Integer)
    position = Column(String(60))
    age = Column(Integer)
    injury = Column(String(120))
    since = Column(Date)
    expected_return = Column(String(120))
    duration_days = Column(Integer)
    updated_at = Column(DateTime, nullable=False)


class Prediction(Base):
    __tablename__ = "predictions"
    __table_args__ = (
        Index("ix_predictions_match", "match_id"),
    )

    id = Column(Integer, primary_key=True)
    match_id = Column(Integer, ForeignKey("matches.id"), nullable=False)
    home_win_prob = Column(Float, nullable=False)
    draw_prob = Column(Float, nullable=False)
    away_win_prob = Column(Float, nullable=False)
    over_2_5_prob = Column(Float)
    under_2_5_prob = Column(Float)
    expected_home_goals = Column(Float)
    expected_away_goals = Column(Float)
    confidence_score = Column(Float)
    model_version = Column(String(20))
    generated_at = Column(DateTime, nullable=False)

    match = relationship("Match", back_populates="predictions")
