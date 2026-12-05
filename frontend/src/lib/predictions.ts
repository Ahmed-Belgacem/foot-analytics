import type { Prediction } from "./types";

export type Outcome = "Home" | "Draw" | "Away";

export function predictedOutcome(
  p: Prediction
): { winner: Outcome; prob: number } {
  const h = p.home_win_prob ?? 0;
  const d = p.draw_prob ?? 0;
  const a = p.away_win_prob ?? 0;
  if (h >= d && h >= a) return { winner: "Home", prob: h };
  if (a >= d) return { winner: "Away", prob: a };
  return { winner: "Draw", prob: d };
}

export function confidenceTone(c: number | null | undefined): string {
  if (c === null || c === undefined) {
    return "bg-[var(--color-surface-light)] text-[var(--color-text-dim)]";
  }
  if (c >= 20) return "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400";
  if (c >= 10) return "bg-blue-500/20 text-blue-700 dark:text-blue-400";
  return "bg-[var(--color-surface-light)] text-[var(--color-text-dim)]";
}

export function fmtConfidence(c: number | null | undefined): string {
  return c === null || c === undefined ? "—" : `${Math.round(c)}%`;
}