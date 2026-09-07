"""Create all database tables. Usage: python scripts/init_db.py"""

import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.db.session import Base, engine, SessionLocal
from app.models.models import Team, Match, MatchStats, Odds, Lineup, Prediction  # noqa: F401


from sqlalchemy import text


def main():
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE"))
        conn.execute(text("CREATE SCHEMA public"))
    Base.metadata.create_all(bind=engine)
    print("Database tables recreated.")


if __name__ == "__main__":
    main()