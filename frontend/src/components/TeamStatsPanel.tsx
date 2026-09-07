import type { TeamStats } from "@/lib/types";
import FormStreak from "./FormStreak";

interface Props {
  teamName: string;
  stats: TeamStats;
}

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export default function TeamStatsPanel({ teamName, stats }: Props) {
  return (
    <div className="card p-4">
      <h3 className="mb-3 text-base font-bold">{teamName}</h3>

      <div className="mb-4">
        <div className="mb-1 text-xs text-[var(--color-text-dim)]">Last 5 form</div>
        <FormStreak results={stats.form5.results} />
        <div className="mt-1 text-xs text-[var(--color-text-dim)]">
          {stats.form5.points} pts · {stats.form5.wins}W {stats.form5.draws}D {stats.form5.losses}L
        </div>
      </div>

      <div className="mb-4">
        <div className="mb-1 text-xs text-[var(--color-text-dim)]">Last 10</div>
        <FormStreak results={stats.form10.results} />
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <WinRateCell label="All" wr={stats.win_rate} />
        <WinRateCell label="Home" wr={stats.win_rate_home} />
        <WinRateCell label="Away" wr={stats.win_rate_away} />
      </div>

      <div className="border-t border-[var(--color-border)] pt-3">
        <div className="mb-2 text-xs text-[var(--color-text-dim)]">Goals (per game)</div>
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div>
            <div className="font-semibold text-emerald-400">{stats.goals_overall.for_per_game}</div>
            <div className="text-[10px] text-[var(--color-text-dim)]">F overall</div>
          </div>
          <div>
            <div className="font-semibold text-rose-400">{stats.goals_overall.against_per_game}</div>
            <div className="text-[10px] text-[var(--color-text-dim)]">A overall</div>
          </div>
          <div>
            <div className="font-semibold">{stats.goals_recent5.for_per_game}</div>
            <div className="text-[10px] text-[var(--color-text-dim)]">F last 5</div>
          </div>
        </div>
      </div>
    </div>
  );
}

function WinRateCell({ label, wr }: { label: string; wr: { win_rate: number } }) {
  return (
    <div className="rounded bg-[var(--color-surface-light)] p-2">
      <div className="text-xs text-[var(--color-text-dim)]">{label}</div>
      <div className="text-lg font-bold">{pct(wr.win_rate)}</div>
    </div>
  );
}