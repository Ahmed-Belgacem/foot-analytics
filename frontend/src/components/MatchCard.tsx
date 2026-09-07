import Link from "next/link";
import type { Match, Prediction } from "@/lib/types";
import {
  confidenceTone,
  fmtConfidence,
  predictedOutcome,
} from "@/lib/predictions";

interface Props {
  match: Match;
  prediction?: Prediction | null;
}

function fmtDate(d: string): string {
  return new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", year: "numeric" }
  );
}

export default function MatchCard({ match, prediction }: Props) {
  const scheduled = match.status === "scheduled";
  return (
    <Link
      href={`/matches/${match.id}`}
      className="card block p-4 transition-colors hover:border-[var(--color-brand)]"
    >
      <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-text-dim)]">
        <span>{fmtDate(match.date)}</span>
        {scheduled && prediction ? (
          <ConfidenceChip prediction={prediction} />
        ) : (
          <span className="rounded bg-[var(--color-surface-light)] px-2 py-0.5">
            {scheduled ? "Upcoming" : `${match.home_goals ?? "-"} - ${match.away_goals ?? "-"}`}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <TeamRow name={match.home_team?.name ?? "?"} strong={!scheduled && (match.home_goals ?? 0) > (match.away_goals ?? 0)} />
        <TeamRow name={match.away_team?.name ?? "?"} strong={!scheduled && (match.away_goals ?? 0) > (match.home_goals ?? 0)} />
      </div>
    </Link>
  );
}

function ConfidenceChip({ prediction }: { prediction: Prediction }) {
  const { winner, prob } = predictedOutcome(prediction);
  const conf = prediction.confidence_score ?? null;
  return (
    <span
      className={`rounded px-2 py-0.5 font-medium ${confidenceTone(conf)}`}
      title={`Predicted outcome: ${winner} (${(prob * 100).toFixed(0)}%)`}
    >
      {winner} · {fmtConfidence(conf)}
    </span>
  );
}

function TeamRow({ name, strong }: { name: string; strong: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className={strong ? "font-semibold" : ""}>{name}</span>
      <span className="text-sm text-[var(--color-text-dim)]">View analysis →</span>
    </div>
  );
}