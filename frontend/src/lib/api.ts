import type {
  Match,
  MatchDetail,
  MatchAnalysis,
  MatchValue,
  ValueBet,
  StandingsData,
  TeamProfile,
  ScheduledFixture,
  ModelPerformance,
  GoalsPerformance,
  FixturesResponse,
  SeasonsResponse,
} from "./types";

const API_BASE = (
  (typeof window === "undefined"
    ? process.env.API_ORIGIN || process.env.NEXT_PUBLIC_API_URL
    : process.env.NEXT_PUBLIC_API_URL) ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function get<T>(path: string): Promise<T> {
  // The Next.js rewrite proxies /api/* -> backend when running same-origin.
  // When NEXT_PUBLIC_API_URL is set, call it directly.
  const url = API_BASE ? `${API_BASE}${path}` : path;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`API ${path} -> ${res.status}`);
  }
  return res.json();
}

export async function fetchUpcomingMatches(limit = 20): Promise<Match[]> {
  const data = await get<{ matches: Match[] }>(
    `/matches?upcoming=true&limit=${limit}`
  );
  return data.matches;
}

export async function fetchPredictions(limit = 20): Promise<ScheduledFixture[]> {
  return get<ScheduledFixture[]>(`/predictions?limit=${limit}`);
}

export async function fetchRecentMatches(limit = 10): Promise<Match[]> {
  const data = await get<{ matches: Match[] }>(
    `/matches?upcoming=false&limit=${limit}`
  );
  return data.matches;
}

export async function fetchMatch(id: string | number): Promise<MatchDetail> {
  return get<MatchDetail>(`/matches/${id}`);
}

export async function fetchMatchAnalysis(id: string | number): Promise<MatchAnalysis> {
  return get<MatchAnalysis>(`/matches/${id}/analysis`);
}

export async function fetchMatchValue(id: string | number): Promise<MatchValue> {
  return get<MatchValue>(`/matches/${id}/value`);
}

export async function fetchValueBetsToday(
  minEv = 0.05,
  limit = 20
): Promise<ValueBet[]> {
  const data = await get<ValueBet[]>(`/values/today?min_ev=${minEv}&limit=${limit}`);
  return data;
}

export async function fetchCurrentStandings(): Promise<StandingsData> {
  return get<StandingsData>(`/standings/current`);
}

export async function fetchTeam(id: string | number): Promise<TeamProfile> {
  return get<TeamProfile>(`/teams/${id}`);
}
export async function fetchModelPerformance(limit = 500): Promise<ModelPerformance> {
  return get<ModelPerformance>(`/predictions/performance?limit=${limit}`);
}

export async function fetchGoalsPerformance(limit = 500): Promise<GoalsPerformance> {
  return get<GoalsPerformance>(`/predictions/goals-performance?limit=${limit}`);
}

export async function fetchFixtures(
  season?: string,
  status: "all" | "upcoming" | "results" = "all",
  limit?: number
): Promise<FixturesResponse> {
  const params = new URLSearchParams({ status });
  if (season) params.set("season", season);
  if (limit) params.set("limit", String(limit));
  return get<FixturesResponse>(`/fixtures?${params.toString()}`);
}

export async function fetchSeasons(): Promise<SeasonsResponse> {
  return get<SeasonsResponse>("/fixtures/seasons");
}
