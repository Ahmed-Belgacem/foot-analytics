import { fetchMatch, fetchMatchAnalysis } from "@/lib/api";
import ConfidenceGauge from "@/components/ConfidenceGauge";
import InjuryPanel from "@/components/InjuryPanel";
import LineupPanel from "@/components/LineupPanel";
import OddsComparison from "@/components/OddsComparison";
import TeamStatsPanel from "@/components/TeamStatsPanel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const match = await fetchMatch(id);
  return {
    title: `${match.home_team?.name} vs ${match.away_team?.name} — Foot Analytics`,
  };
}

function fmtDate(d: string): string {
  return new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString(
    "en-GB",
    { weekday: "short", day: "numeric", month: "long", year: "numeric" }
  );
}

function pct(x: number): string {
  return `${(x * 100).toFixed(0)}%`;
}

function ProbBar({ home, draw, away }: { home: number; draw: number; away: number }) {
  return (
    <div className="flex h-6 w-full overflow-hidden rounded-full bg-[var(--color-surface-light)]">
      <div style={{ width: `${home * 100}%` }} className="bg-emerald-500 transition-all" title={`Home ${pct(home)}`} />
      <div style={{ width: `${draw * 100}%` }} className="bg-gray-400 transition-all" title={`Draw ${pct(draw)}`} />
      <div style={{ width: `${away * 100}%` }} className="bg-sky-500 transition-all" title={`Away ${pct(away)}`} />
    </div>
  );
}

export default async function MatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [match, analysis] = await Promise.all([
    fetchMatch(id),
    fetchMatchAnalysis(id),
  ]);

  const pred = analysis.prediction;
  const scheduled = match.status === "scheduled";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card p-6">
        <div className="mb-2 flex items-center justify-between text-xs text-[var(--color-text-dim)]">
          <span>{fmtDate(match.date)}</span>
          <span className="rounded bg-[var(--color-surface-light)] px-2 py-0.5 capitalize">
            {scheduled ? "Upcoming" : `FT ${match.home_goals} - ${match.away_goals}`}
          </span>
        </div>
        <h1 className="flex items-center justify-between gap-4 text-xl font-bold">
          <span className="flex-1 text-left">
            <a href={`/teams/${match.home_team_id}`} className="transition-colors hover:text-[var(--color-brand)]">
              {match.home_team?.name}
            </a>
          </span>
          <span className="text-[var(--color-text-dim)]">vs</span>
          <span className="flex-1 text-right">
            <a href={`/teams/${match.away_team_id}`} className="transition-colors hover:text-[var(--color-brand)]">
              {match.away_team?.name}
            </a>
          </span>
        </h1>
        {match.season && (
          <div className="mt-1 text-center text-xs text-[var(--color-text-dim)]">{match.season}</div>
        )}
      </div>

      {/* Prediction */}
      {pred && (
        <div className="card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-[var(--color-brand)]">Model Prediction</h2>
            <ConfidenceGauge confidence={pred.confidence ?? 0} size={80} />
          </div>

          <div className="mb-4 flex items-center justify-between gap-4">
            <span className="w-24 truncate text-sm font-medium">{match.home_team?.name}</span>
            <ProbBar home={pred.home_win} draw={pred.draw} away={pred.away_win} />
            <span className="w-24 truncate text-right text-sm font-medium">{match.away_team?.name}</span>
          </div>

          <div className="mb-4 grid grid-cols-3 gap-2 text-center text-sm">
            <div>
              <div className="text-emerald-700 dark:text-emerald-400">{pct(pred.home_win)}</div>
              <div className="text-xs text-[var(--color-text-dim)]">Home win</div>
            </div>
            <div>
              <div className="text-[var(--color-text-dim)]">{pct(pred.draw)}</div>
              <div className="text-xs text-[var(--color-text-dim)]">Draw</div>
            </div>
            <div>
              <div className="text-sky-700 dark:text-sky-400">{pct(pred.away_win)}</div>
              <div className="text-xs text-[var(--color-text-dim)]">Away win</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-[var(--color-border)] pt-3 text-sm">
            <span>
              Expected goals:{" "}
              <b>{pred.expected_home_goals.toFixed(2)}</b> - <b>{pred.expected_away_goals.toFixed(2)}</b>
            </span>
            <span>
              Over 2.5: <b>{pct(pred.over_2_5)}</b>
            </span>
            {pred.model_fit_span && (
              <span className="text-xs text-[var(--color-text-dim)]">
                Model trained on {pred.model_fit_span}
              </span>
            )}
          </div>
        </div>
      )}

      {!pred && (
        <div className="card p-6 text-sm text-[var(--color-text-dim)]">
          No prediction available for this match.
        </div>
      )}

      {/* Team news — injuries + confirmed lineups (~1h before kickoff) */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Team news & lineups</h2>

        {analysis.injuries?.home.length || analysis.injuries?.away.length ? (
          <div className="grid gap-4 md:grid-cols-2">
            <InjuryPanel side={analysis.injuries.home} name={match.home_team?.name ?? "Home"} />
            <InjuryPanel side={analysis.injuries.away} name={match.away_team?.name ?? "Away"} />
          </div>
        ) : null}

        {analysis.lineups?.home || analysis.lineups?.away ? (
          <div className={`grid gap-4 md:grid-cols-2 ${analysis.injuries?.home.length || analysis.injuries?.away.length ? "mt-4" : ""}`}>
            {analysis.lineups.home && <LineupPanel side={analysis.lineups.home} />}
            {analysis.lineups.away && <LineupPanel side={analysis.lineups.away} />}
          </div>
        ) : (
          <div className="card p-6 text-sm text-[var(--color-text-dim)]">
            {scheduled
              ? "Confirmed lineups appear here around one hour before kickoff, once announced."
              : "No lineup data recorded for this match."}
          </div>
        )}
      </section>

      {/* Odds */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">
          {scheduled ? "Odds comparison (live)" : "Odds comparison (closing)"}
        </h2>
        <div className="card p-4">
          <OddsComparison odds={match.odds} />
        </div>
      </section>

      {/* Team stats */}
      <section>
        <h2 className="mb-3 text-lg font-semibold">Team analysis</h2>
        <div className="grid gap-4 md:grid-cols-2">
          {analysis.home_stats && (
            <TeamStatsPanel teamName={analysis.home_team ?? "Home"} stats={analysis.home_stats} />
          )}
          {analysis.away_stats && (
            <TeamStatsPanel teamName={analysis.away_team ?? "Away"} stats={analysis.away_stats} />
          )}
        </div>
      </section>
    </div>
  );
}