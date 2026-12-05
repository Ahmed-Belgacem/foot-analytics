export interface Team {
  id: number;
  name: string;
  short_name?: string | null;
  elo_rating?: number | null;
}

export interface Odds {
  id: number;
  bookmaker: string;
  home_win?: number | null;
  draw?: number | null;
  away_win?: number | null;
  over_2_5?: number | null;
  under_2_5?: number | null;
  timestamp: string;
}

export interface Match {
  id: number;
  season: string;
  matchday?: number | null;
  date: string;
  time?: string | null;
  home_team_id: number;
  away_team_id: number;
  home_goals?: number | null;
  away_goals?: number | null;
  status: string;
  home_team?: Team;
  away_team?: Team;
}

export interface MatchDetail extends Match {
  odds: Odds[];
  predictions: Prediction[];
}

export interface ScheduledFixture extends Match {
  prediction?: Prediction | null;
}

export interface Prediction {
  id: number;
  home_win_prob: number;
  draw_prob: number;
  away_win_prob: number;
  over_2_5_prob?: number | null;
  under_2_5_prob?: number | null;
  expected_home_goals?: number | null;
  expected_away_goals?: number | null;
  confidence_score?: number | null;
  model_version?: string | null;
  generated_at: string;
}

export interface FormBlock {
  played: number;
  results: string[];
  points: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  points_per_game: number;
}

export interface WinRate {
  played: number;
  win_rate: number;
  draw_rate: number;
  loss_rate: number;
}

export interface GoalsAvg {
  played: number;
  for_per_game: number;
  against_per_game: number;
}

export interface TeamStats {
  form5: FormBlock;
  form10: FormBlock;
  win_rate: WinRate;
  win_rate_home: WinRate;
  win_rate_away: WinRate;
  goals_overall: GoalsAvg;
  goals_recent10: GoalsAvg;
  goals_recent5: GoalsAvg;
}

export interface LineupPlayer {
  name?: string | null;
  position?: string | null;
  position_info?: string | null;
  shirt_number?: number | null;
  captain?: boolean;
  player_id?: number | null;
}

export interface MatchLineup {
  team_id: number;
  team_name?: string | null;
  formation?: string | null;
  lineup: LineupPlayer[];
  substitutes: LineupPlayer[];
  updated_at?: string | null;
}

export interface InjuryInfo {
  player_name: string;
  position?: string | null;
  age?: number | null;
  injury?: string | null;
  since?: string | null;
  expected_return?: string | null;
  duration_days?: number | null;
}

export interface MatchAnalysis {
  match_id: number;
  date: string;
  status: string;
  home_team?: string | null;
  away_team?: string | null;
  home_goals?: number | null;
  away_goals?: number | null;
  home_stats?: TeamStats;
  away_stats?: TeamStats;
  lineups?: { home: MatchLineup | null; away: MatchLineup | null } | null;
  injuries?: {
    home: InjuryInfo[];
    away: InjuryInfo[];
    source?: string | null;
    updated_at?: string | null;
  } | null;
  prediction?: {
    home_win: number;
    draw: number;
    away_win: number;
    over_2_5: number;
    under_2_5: number;
    expected_home_goals: number;
    expected_away_goals: number;
    model_fit_span?: string;
    confidence?: number;
  };
}

export interface ValuePick {
  outcome: string;
  team?: string | null;
  available: boolean;
  model_prob?: number | null;
  bookmaker?: string | null;
  decimal_odds?: number | null;
  implied_prob?: number | null;
  fair_odds?: number | null;
  edge?: number | null;
  ev_percent?: number | null;
  kelly_fraction?: number | null;
  value: boolean;
}

export interface OverUnderValue {
  line?: number;
  prob?: number | null;
  bookmaker?: string | null;
  decimal_odds?: number | null;
  implied_prob?: number | null;
  ev_percent?: number | null;
  kelly_fraction?: number | null;
  value: boolean;
}

export interface MatchValue {
  match_id: number;
  home_team?: string | null;
  away_team?: string | null;
  date?: string | null;
  picks?: ValuePick[];
  best_pick?: ValuePick | null;
  over_under?: { over?: OverUnderValue; under?: OverUnderValue } | null;
  error?: string | null;
}

export interface ValueBet {
  match_id: number;
  home_team: string;
  away_team: string;
  date: string;
  outcome: string;
  team?: string;
  bookmaker: string;
  decimal_odds: number;
  ev_percent: number;
}

export interface StandingRowData {
  position: number;
  team_id: number;
  team_name: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points: number;
}

export interface StandingsData {
  season: string;
  rows: StandingRowData[];
}

export interface TeamRecord {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points: number;
  points_per_game: number;
}

export interface TeamResult {
  match_id: number;
  date: string;
  home: boolean;
  opponent: string;
  goals_for: number;
  goals_against: number;
  result: "W" | "D" | "L";
}

export interface TeamUpcoming {
  match_id: number;
  date: string;
  home: string;
  away: string;
  is_home: boolean;
  opponent: string;
}

export interface TeamProfile {
  team: { id: number; name: string; short_name?: string | null };
  season: string;
  position: number | null;
  record: TeamRecord;
  form: string[];
  home_record: Omit<TeamRecord, "points_per_game">;
  away_record: Omit<TeamRecord, "points_per_game">;
  recent_results: TeamResult[];
  upcoming: TeamUpcoming[];
}
export interface ModelPerformanceRow {
  match_id: number;
  date: string;
  season: string;
  home: string;
  away: string;
  home_goals: number;
  away_goals: number;
  pick: "H" | "D" | "A";
  probs: { home: number; draw: number; away: number };
  confidence?: number | null;
  expected_home_goals?: number | null;
  expected_away_goals?: number | null;
  model_version?: string | null;
  generated_at?: string | null;
  correct: boolean;
}

export interface PerformanceTier {
  tier: string;
  count: number;
  correct: number;
  accuracy: number | null;
}

export interface PerformanceOutcome {
  pick: string;
  count: number;
  correct: number;
  accuracy: number | null;
}

export interface ModelPerformance {
  season: string | null;
  total: number;
  resolved: number;
  finished_total: number;
  unpredicted: number;
  correct: number;
  accuracy: number | null;
  brier: number | null;
  log_loss: number | null;
  avg_confidence: number | null;
  by_confidence: PerformanceTier[];
  by_outcome: PerformanceOutcome[];
  rows: ModelPerformanceRow[];
}

export interface GoalsPerformanceRow {
  match_id: number;
  date: string;
  season: string;
  home: string;
  away: string;
  home_goals: number;
  away_goals: number;
  total_goals: number;
  over_prob: number;
  under_prob: number;
  pick: "over" | "under";
  actual: "over" | "under";
  correct: boolean;
  expected_home_goals: number;
  expected_away_goals: number;
  expected_total_goals: number;
  home_error: number;
  away_error: number;
  total_error: number;
  within_1: boolean;
}

export interface MarketSide {
  count: number;
  correct: number;
  accuracy: number | null;
}

export interface OverUnderPerformance {
  accuracy: number | null;
  brier: number | null;
  log_loss: number | null;
  actual_over: number;
  actual_under: number;
  over: MarketSide;
  under: MarketSide;
}

export interface XgPerformance {
  mae_total: number | null;
  rmse_total: number | null;
  bias_total: number | null;
  mae_home: number | null;
  mae_away: number | null;
  within_1: number | null;
}

export interface GoalsPerformance {
  season: string | null;
  total: number;
  finished_total: number;
  unpredicted: number;
  over_under: OverUnderPerformance;
  xg: XgPerformance;
  rows: GoalsPerformanceRow[];
}

/* ------------------------------------------------------------------ */
/* Fixtures hub (day-grouped fixtures + results)                       */
/* ------------------------------------------------------------------ */

export interface FixtureTeam {
  id: number;
  name: string;
  short_name?: string | null;
}

export interface FixturePrediction {
  home_win: number;
  draw: number;
  away_win: number;
  over_2_5?: number | null;
  under_2_5?: number | null;
  expected_home_goals?: number | null;
  expected_away_goals?: number | null;
  confidence?: number | null;
  model_version?: string | null;
  generated_at?: string | null;
}

export interface FixtureOdds {
  home_win?: number | null;
  draw?: number | null;
  away_win?: number | null;
  over_2_5?: number | null;
  under_2_5?: number | null;
}

export interface Fixture {
  id: number;
  season: string;
  matchday?: number | null;
  date: string;
  time?: string | null;
  status: string;
  home_goals?: number | null;
  away_goals?: number | null;
  home_team?: FixtureTeam | null;
  away_team?: FixtureTeam | null;
  prediction?: FixturePrediction | null;
  odds?: FixtureOdds | null;
}

export interface FixturesResponse {
  season: string;
  total: number;
  matches: Fixture[];
}

export interface SeasonInfo {
  season: string;
  matches: number;
  current: boolean;
}

export interface SeasonsResponse {
  current?: string | null;
  seasons: SeasonInfo[];
}
