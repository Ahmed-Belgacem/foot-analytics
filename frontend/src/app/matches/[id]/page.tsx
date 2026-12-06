import Link from "next/link";
import { fetchMatch, fetchMatchAnalysis } from "@/lib/api";
import ConfidenceGauge from "@/components/ConfidenceGauge";
import InjuryPanel from "@/components/InjuryPanel";
import LineupPanel from "@/components/LineupPanel";
import OddsComparison from "@/components/OddsComparison";
import TeamBadge from "@/components/TeamBadge";
import TeamStatsPanel from "@/components/TeamStatsPanel";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const match = await fetchMatch(id);
  return {
    title: `${match.home_team?.name} vs ${match.away_team?.name}`,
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
      <div style={{ width: `${home * 100}%` }} className="bg-[var(--color-brand)] transition-all" title={`Home ${pct(home)}`} />
      <div style={{ width: `${draw * 100}%` }} className="bg-[var(--color-draw)] transition-all" title={`Draw ${pct(draw)}`} />
      <div style={{ width: `${away * 100}%` }} className="bg-[var(--color-away)] transition-all" title={`Away ${pct(away)}`} />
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
    <div className="space-y-8">
      {/* Header */}
      <div className="border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 sm:p-8">
        <h1 className="sr-only">
          {match.home_team?.name} vs {match.away_team?.name} — {fmtDate(match.date)}
        </h1>
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
          <span>{fmtDate(match.date)}</span>
          <span className="border border-white/10 px-2 py-0.5 tracking-[0.14em]">
            {scheduled ? "upcoming" : `FT ${match.home_goals} – ${match.away_goals}`}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <Link
            href={`/teams/${match.home_team_id}`}
            className="group flex flex-col items-center gap-2 text-center"
          >
            <TeamBadge name={match.home_team?.name ?? "Home"} size="xl" />
            <span className="text-base font-medium leading-tight transition-colors group-hover:text-[var(--color-brand-bright)]">
              {match.home_team?.name}
            </span>
          </Link>

          <span className="font-display text-xs uppercase tracking-[0.2em] text-[var(--color-text-dim)]">
            v
          </span>

          <Link
            href={`/teams/${match.away_team_id}`}
            className="group flex flex-col items-center gap-2 text-center"
          >
            <TeamBadge name={match.away_team?.name ?? "Away"} size="xl" />
            <span className="text-base font-medium leading-tight transition-colors group-hover:text-[var(--color-brand-bright)]">
              {match.away_team?.name}
            </span>
          </Link>
        </div>

        {match.season && (
          <div className="eyebrow mt-6 text-center">{match.season}</div>
        )}
      </div>

      {/* Prediction */}
      {pred && (
        <div className="border border-[var(--color-rule)] bg-[var(--color-surface)] p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-[var(--color-brand-bright)]">
              Model prediction
            </h2>
            <ConfidenceGauge confidence={pred.confidence ?? 0} size={80} />
          </div>

          <div className="mb-4 flex items-center justify-between gap-4">
            <span className="w-24 truncate text-sm font-medium">{match.home_team?.name}</span>
            <ProbBar home={pred.home_win} draw={pred.draw} away={pred.away_win} />
            <span className="w-24 truncate text-right text-sm font-medium">{match.away_team?.name}</span>
          </div>

          <div className="mb-5 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="tabular font-display text-xl text-[#ff7386]">
                {pct(pred.home_win)}
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
                Home win
              </div>
            </div>
            <div>
              <div className="tabular font-display text-xl text-[var(--color-text)]">
                {pct(pred.draw)}
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
                Draw
              </div>
            </div>
            <div>
              <div className="tabular font-display text-xl text-[var(--color-text)]">
                {pct(pred.away_win)}
              </div>
              <div className="mt-0.5 text-[10px] uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
                Away win
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-[var(--color-rule)] pt-4 text-sm">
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
        <div className="border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-dim)]">
          No prediction available for this match.
        </div>
      )}

      {/* Team news — injuries + confirmed lineups (~1h before kickoff) */}
      <section>
        <h2 className="mb-4 font-display text-2xl font-medium tracking-[-0.02em]">
          Team news &amp; lineups
        </h2>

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
          <div className="border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-dim)]">
            {scheduled
              ? "Confirmed lineups appear here around one hour before kickoff, once announced."
              : "No lineup data recorded for this match."}
          </div>
        )}
      </section>

      {/* Odds */}
      <section>
        <h2 className="mb-4 font-display text-2xl font-medium tracking-[-0.02em]">
          {scheduled ? "Odds comparison (live)" : "Odds comparison (closing)"}
        </h2>
        <div className="card p-4">
          <OddsComparison odds={match.odds} />
        </div>
      </section>

      {/* Team stats */}
      <section>
        <h2 className="mb-4 font-display text-2xl font-medium tracking-[-0.02em]">
          Team analysis
        </h2>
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