import { fetchUpcomingMatches, fetchRecentMatches, fetchValueBetsToday } from "@/lib/api";
import MatchCard from "@/components/MatchCard";
import type { Match, ValueBet } from "@/lib/types";

export const metadata = { title: "Foot Analytics — Matches" };

export default async function HomePage() {
  let upcoming: Match[] = [];
  let recent: Match[] = [];
  let valueBets: ValueBet[] = [];
  let error: string | null = null;

  try {
    [upcoming, recent, valueBets] = await Promise.all([
      fetchUpcomingMatches(20),
      fetchRecentMatches(10),
      fetchValueBetsToday(0.05, 20),
    ]);
  } catch (e) {
    error = e instanceof Error ? e.message : "Failed to load matches";
  }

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
              <MatchCard key={m.id} match={m} />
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