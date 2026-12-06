from pathlib import Path

from pydantic_settings import BaseSettings

_REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://foot:foot@127.0.0.1:5432/foot"
    ODDS_API_KEY: str = ""
    FOOTBALL_DATA_ORG_KEY: str = ""
    OPENAI_API_KEY: str = ""
    HISTORICAL_DATA_PATH: str = "data/"
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:3001,http://127.0.0.1:3000,http://127.0.0.1:3001"

    @property
    def cors_origins(self) -> list[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        return origins or ["http://localhost:3000"]

    class Config:
        env_file = str(_REPO_ROOT / ".env")


settings = Settings()
