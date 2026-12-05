import Link from "next/link";
import type { Fixture, FixturePrediction } from "@/lib/types";
import TeamBadge from "./TeamBadge";

type Outcome = "H" | "D" | "A";

const LABEL: Record<Outcome, string> = { H: "Home", D: "Draw", A: "Away" };

const PICK_STYLE: Record<Outcome, string> = {
  H: "border-emerald-600/25 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-300",
  D: "border-amber-600/25 bg-amber-600/10 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-300",
  A: "border-blue-600/25 bg-blue-600/10 text-blue-800 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-blue-300",
};

function pickFromPrediction(prediction: FixturePrediction): {
  pick: Outcome;
  prob: number;
} {
  const home = prediction.home_win ?? 0;
  const draw = prediction.draw ?? 0;
  const away = prediction.away_win ?? 0;
  if (home >= draw && home >= away) return { pick: "H", prob: home };
  if (away >= draw) return { pick: "A", prob: away };
  return { pick: "D", prob: draw };
}

function actualOutcome(match: Fixture): Outcome | null {
  if (match.home_goals == null || match.away_goals == null) return null;
  if (match.home_goals > match.away_goals) return "H";
  if (match.home_goals < match.away_goals) return "A";
  return "D";
}

function kickoff(time?: string | null): string {
  return time ? time.slice(0, 5) : "—";
}

export default function MatchRow({ match }: { match: Fixture }) {
  const finished = match.status === "finished";
  const prediction = match.prediction;
  const pick = prediction ? pickFromPrediction(prediction) : null;
  const actual = actualOutcome(match);
  const correct =
    finished && pick && actual ? pick.pick === actual : null;

  return (
    <Link
      href={`/matches/${match.id}`}
      className="group grid grid-cols-[2.75rem_minmax(0,1fr)_3rem_minmax(0,1fr)] items-center gap-2 px-3 py-3 transition-colors hover:bg-[var(--color-surface-light)] sm:grid-cols-[3.5rem_minmax(0,1fr)_3.5rem_minmax(0,1fr)_9.5rem] sm:gap-3 sm:px-4"
    >
      <span className="tabular text-[11px] font-medium uppercase text-[var(--color-text-dim)] sm:text-xs">
        {finished ? "FT" : kickoff(match.time)}
      </span>

      <div className="flex min-w-0 items-center justify-end gap-2 text-right">
        <span className="truncate text-sm font-medium">
          {match.home_team?.name ?? "?"}
        </span>
        <TeamBadge name={match.home_team?.name ?? "?"} size="sm" />
      </div>

      <div className="text-center">
        {finished ? (
          <span className="tabular text-sm font-bold">
            {match.home_goals}–{match.away_goals}
          </span>
        ) : (
          <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-dim)]">
            vs
          </span>
        )}
      </div>

      <div className="flex min-w-0 items-center gap-2">
        <TeamBadge name={match.away_team?.name ?? "?"} size="sm" />
        <span className="truncate text-sm font-medium">
          {match.away_team?.name ?? "?"}
        </span>
      </div>

      <div className="col-span-4 flex items-center justify-end gap-2 sm:col-span-1">
        {pick && (
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold sm:text-[11px] ${PICK_STYLE[pick.pick]}`}
            title={`${LABEL[pick.pick]} win · ${Math.round(pick.prob * 100)}% model probability`}
          >
            {LABEL[pick.pick]}{" "}
            <span className="tabular">{Math.round(pick.prob * 100)}%</span>
          </span>
        )}
        {correct != null && (
          <span
            className={`text-xs font-bold ${
              correct
                ? "text-emerald-700 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            }`}
            title={correct ? "Model pick correct" : "Model pick wrong"}
          >
            {correct ? "✓" : "✗"}
          </span>
        )}
        <span
          aria-hidden="true"
          className="text-lg leading-none text-[var(--color-text-dim)] transition-transform group-hover:translate-x-0.5"
        >
          ›
        </span>
      </div>
    </Link>
  );
}
