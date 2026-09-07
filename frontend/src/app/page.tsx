import {
  fetchUpcomingMatches,
  fetchRecentMatches,
  fetchValueBetsToday,
  fetchPredictions,
} from "@/lib/api";
import MatchCard from "@/components/MatchCard";
import type { Match, ValueBet, ScheduledFixture } from "@/lib/types";
import {
  confidenceTone,
  fmtConfidence,
  predictedOutcome,
} from "@/lib/predictions";

export const metadata = { title: "Foot Analytics — Matches" };

export default async function HomePage() {
  let upcoming: Match[] = [];
  let recent: Match[] = [];
  let valueBets: ValueBet[] = [];
  let predictions: ScheduledFixture[] = [];
  let error: string | null = null;

  try {
    [upcoming, recent, valueBets, predictions] = await Promise.all([
      fetchUpcomingMatches(20),
      fetchRecentMatches(10),
      fetchValueBetsToday(0.05, 20),
      fetchPredictions(20),
    ]);
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to load matches";
  }

  const predById = new Map(predictions.map((p) => [p.id, p.prediction ?? null]));
  const confident = predictions
    .filter((p) => p.prediction != null)
    .sort(
      (a, b) =>
        (b.prediction!.confidence_score ?? 0) -
        (a.prediction!.confidence_score ?? 0)
    )
    .slice(0, 5);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">English Premier League</h1>
        <p className="text-sm text-[var(--color-text-dim)]">
          Model predictions + team analysis for every match
        </p>
      </div>

      {error && (
        <div className="mb-6 rounded border border-rose-500/50 bg-rose-500/10 p-4 text-sm">
          Could not reach the backend: {error}. Is it running on port 8000?
        </div>
      )}

      {valueBets.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-emerald-400">
            Value bets today
          </h2>
          <div className="card divide-y divide-[var(--color-border)]/40">
            {valueBets.map((b) => (
              <a
                key={`${b.match_id}-${b.outcome}`}
                href={`/matches/${b.match_id}`}
                className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-[var(--color-surface-light)]"
              >
                <div>
                  <div className="font-medium">
                    {b.home_team} vs {b.away_team}
                  </div>
                  <div className="text-xs text-[var(--color-text-dim)]">
                    {b.outcome} · {b.bookmaker} @ {b.decimal_odds?.toFixed(2)}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-semibold text-emerald-400">
                    +{b.ev_percent?.toFixed(1)}% EV
                  </div>
                  <div className="text-xs text-[var(--color-text-dim)]">{b.date}</div>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {confident.length > 0 && (
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-[var(--color-brand)]">
            Most confident predictions
          </h2>
          <div className="card divide-y divide-[var(--color-border)]/40">
            {confident.map((m) => {
              const pred = m.prediction!;
              const { winner, prob } = predictedOutcome(pred);
              const conf = pred.confidence_score ?? null;
              return (
                <a
                  key={m.id}
                  href={`/matches/${m.id}`}
                  className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-[var(--color-surface-light)]"
                >
                  <div>
                    <div className="font-medium">
                      {m.home_team?.name ?? "?"} vs {m.away_team?.name ?? "?"}
                    </div>
                    <div className="text-xs text-[var(--color-text-dim)]">
                      {winner} win · {(prob * 100).toFixed(0)}% ·{" "}
                      {m.home_team?.name} {((pred.home_win_prob ?? 0) * 100).toFixed(0)}% /{" "}
                      Draw {((pred.draw_prob ?? 0) * 100).toFixed(0)}% /{" "}
                      {m.away_team?.name} {((pred.away_win_prob ?? 0) * 100).toFixed(0)}%
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-medium ${confidenceTone(conf)}`}
                  >
                    {fmtConfidence(conf)} confidence
                  </span>
                </a>
              );
            })}
          </div>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-brand)]">
          Upcoming fixtures
        </h2>
        {upcoming.length === 0 ? (
          <div className="card p-6 text-sm text-[var(--color-text-dim)]">
            No upcoming fixtures loaded yet. Live odds/fixtures will populate this once wired up. Showing recent results below.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                prediction={predById.get(m.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-text)]">
          Recent results
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {recent.map((m) => (
            <MatchCard key={m.id} match={m} />
          ))}
        </div>
      </section>
    </div>
  );
}