"""Long-running scheduler: refresh live fixtures/odds + precompute predictions.

Run as its own process (personal tool) or as a docker-compose service
(`sync` service). Loops forever; pairs well with a daily cron in prod.

Usage:
    python scripts/run_schedule.py            # every REFRESH_HOURS hours
    python scripts/run_schedule.py --once
"""

import sys
import time
import argparse
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # backend/

from scripts.sync_live import sync as sync_live
from scripts.sync_current_season import sync as sync_season
from scripts.sync_lineups import sync as sync_lineups
from scripts.precompute_predictions import precompute

REFRESH_HOURS = 3


def run_once() -> None:
    t0 = time.time()
    try:
        result = sync_season()
        print(f"[{datetime.now():%H:%M}] season: {result}", flush=True)
    except Exception as e:
        print(f"[{datetime.now():%H:%M}] season FAILED: {e!r}", flush=True)
    try:
        result = sync_live()
        print(f"[{datetime.now():%H:%M}] odds: {result}", flush=True)
    except Exception as e:
        print(f"[{datetime.now():%H:%M}] odds FAILED: {e!r}", flush=True)
    try:
        result = sync_lineups()
        print(f"[{datetime.now():%H:%M}] lineups: {result}", flush=True)
    except Exception as e:
        print(f"[{datetime.now():%H:%M}] lineups FAILED: {e!r}", flush=True)
    try:
        n = precompute()
        print(f"[{datetime.now():%H:%M}] precompute: {n} predictions", flush=True)
    except Exception as e:
        print(f"[{datetime.now():%H:%M}] precompute FAILED: {e!r}", flush=True)
    print(f"[{datetime.now():%H:%M}] done in {time.time()-t0:.1f}s", flush=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="run once and exit")
    parser.add_argument("--interval-hours", type=float, default=REFRESH_HOURS)
    args = parser.parse_args()

    run_once()
    if args.once:
        return

    while True:
        time.sleep(int(args.interval_hours * 3600))
        run_once()


if __name__ == "__main__":
    main()