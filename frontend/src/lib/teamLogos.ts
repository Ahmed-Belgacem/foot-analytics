/**
 * Real club crests, downloaded from Wikipedia to /public/teams.
 * Keys are the team names exactly as stored in the database; lookups are
 * case-insensitive and fall back to a slugified name.
 */
const CRESTS: Record<string, string> = {
  Arsenal: "arsenal",
  "Aston Villa": "aston-villa",
  Barnsley: "barnsley",
  Birmingham: "birmingham",
  Blackburn: "blackburn",
  Blackpool: "blackpool",
  Bolton: "bolton",
  Bournemouth: "bournemouth",
  Bradford: "bradford",
  Brentford: "brentford",
  Brighton: "brighton",
  Burnley: "burnley",
  Cardiff: "cardiff",
  Charlton: "charlton",
  Chelsea: "chelsea",
  Coventry: "coventry",
  "Crystal Palace": "crystal-palace",
  Derby: "derby",
  Everton: "everton",
  Fulham: "fulham",
  Huddersfield: "huddersfield",
  Hull: "hull",
  Ipswich: "ipswich",
  Leeds: "leeds",
  Leicester: "leicester",
  Liverpool: "liverpool",
  Luton: "luton",
  "Man City": "man-city",
  "Man United": "man-united",
  Middlesbrough: "middlesbrough",
  Newcastle: "newcastle",
  Norwich: "norwich",
  "Nott'M Forest": "nott-m-forest",
  Oldham: "oldham",
  Portsmouth: "portsmouth",
  Qpr: "qpr",
  Reading: "reading",
  "Sheffield United": "sheffield-united",
  "Sheffield Weds": "sheffield-weds",
  Southampton: "southampton",
  Stoke: "stoke",
  Sunderland: "sunderland",
  Swansea: "swansea",
  Swindon: "swindon",
  Tottenham: "tottenham",
  Watford: "watford",
  "West Brom": "west-brom",
  "West Ham": "west-ham",
  Wigan: "wigan",
  Wimbledon: "wimbledon",
  Wolves: "wolves",
};

const BY_LOWER_NAME = new Map(
  Object.entries(CRESTS).map(([name, slug]) => [name.toLowerCase(), slug])
);

function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Returns the public path for a club crest, or null if we have no asset. */
export function crestForTeam(name?: string | null): string | null {
  if (!name) return null;

  const direct = BY_LOWER_NAME.get(name.trim().toLowerCase());
  if (direct) return `/teams/${direct}.png`;

  const slug = slugify(name);
  if (!slug) return null;

  // Only return paths we actually know about, so a 404 never renders a
  // broken image even if the caller passes an unexpected name.
  const known = Object.values(CRESTS).includes(slug);
  return known ? `/teams/${slug}.png` : null;
}

export function hasCrest(name?: string | null): boolean {
  return crestForTeam(name) != null;
}
