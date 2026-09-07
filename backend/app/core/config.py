from pathlib import Path

from pydantic_settings import BaseSettings

_REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://foot:foot@127.0.0.1:5432/foot"
    ODDS_API_KEY: str = ""
    FOOTBALL_DATA_ORG_KEY: str = ""
    OPENAI_API_KEY: str = ""
    HISTORICAL_DATA_PATH: str = "data/"

    class Config:
        env_file = str(_REPO_ROOT / ".env")


settings = Settings()
