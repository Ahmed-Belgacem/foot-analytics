export const DEFAULT_SEASON = "2025-26";

export function allSeasons(): string[] {
  const seasons: string[] = [];
  for (let start = 1993; start <= 2026; start++) {
    seasons.push(`${start}-${String(start + 1).slice(-2)}`);
  }
  return seasons;
}