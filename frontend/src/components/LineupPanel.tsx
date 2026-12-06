import type { LineupPlayer, MatchLineup } from "@/lib/types";

function StarterRow({ p }: { p: LineupPlayer }) {
  return (
    <div className="flex items-center justify-between rounded bg-[var(--color-surface-light)] px-2 py-1 text-sm">
      <span className="flex items-center gap-2 truncate">
        <span className="w-5 text-right font-mono text-xs text-[var(--color-text-dim)]">
          {p.shirt_number ?? "—"}
        </span>
        <span className="truncate">
          {p.name ?? "?"}
          {p.captain && <span className="ml-1 text-xs text-[var(--color-brand-bright)]">(C)</span>}
        </span>
      </span>
      <span className="shrink-0 pl-2 text-xs text-[var(--color-text-dim)]">
        {p.position_info ?? p.position ?? ""}
      </span>
    </div>
  );
}

export default function LineupPanel({ side }: { side: MatchLineup }) {
  return (
    <div className="card p-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-semibold">{side.team_name ?? "?"}</h3>
        <span className="text-xs text-[var(--color-text-dim)]">
          {side.formation ? `${side.formation} formation` : "Lineup"}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        {side.lineup.map((p, i) => (
          <StarterRow key={`${p.player_id ?? i}-${p.name ?? i}`} p={p} />
        ))}
      </div>
      {side.substitutes.length > 0 && (
        <div className="mt-3 border-t border-[var(--color-border)]/40 pt-2">
          <div className="mb-1 text-xs text-[var(--color-text-dim)]">Substitutes</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            {side.substitutes.map((p, i) => (
              <span key={`${p.player_id ?? i}-${p.name ?? i}`} className="text-[var(--color-text-dim)]">
                {p.name ?? "?"}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}