"""Map The Odds API team names to our DB short names, and auto-register new teams.

The historical ETL stores compact names ('Man City', "Nott'M Forest", ...) while
The Odds API returns full names ('Manchester City', 'Nottingham Forest', ...).
Newly promoted teams not present in the DB (e.g. Coventry City) are created on
first sight by the sync script.
"""

API_TO_DB = {
    "Arsenal": "Arsenal",
    "Aston Villa": "Aston Villa",
    "Bournemouth": "Bournemouth",
    "Brentford": "Brentford",
    "Brighton and Hove Albion": "Brighton",
    "Brighton & Hove Albion": "Brighton",
    "Burnley": "Burnley",
    "Chelsea": "Chelsea",
    "Coventry City": "Coventry City",
    "Crystal Palace": "Crystal Palace",
    "Everton": "Everton",
    "Fulham": "Fulham",
    "Hull City": "Hull City",
    "Ipswich Town": "Ipswich",
    "Leeds United": "Leeds",
    "Leicester": "Leicester",
    "Liverpool": "Liverpool",
    "Luton Town": "Luton",
    "Manchester City": "Man City",
    "Manchester United": "Man United",
    "Newcastle United": "Newcastle",
    "Norwich": "Norwich",
    "Nottingham Forest": "Nott'M Forest",
    "Sheffield United": "Sheffield United",
    "Southampton": "Southampton",
    "Sunderland": "Sunderland",
    "Tottenham Hotspur": "Tottenham",
    "West Ham": "West Ham",
    "Watford": "Watford",
    "Wolves": "Wolves",
}

DB_NAMES = set(API_TO_DB.values())


def resolve_db_name(api_name: str) -> str:
    """Normalize an API team name to the DB name, falling back to a cleaned form."""
    if api_name in API_TO_DB:
        return API_TO_DB[api_name]
    cleaned = api_name.replace("FC", "").replace("AFC", "").replace("  ", " ").strip()
    return cleaned or api_name