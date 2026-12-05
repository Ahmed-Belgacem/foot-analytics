import type { InjuryInfo } from "@/lib/types";

export default function InjuryPanel({ side, name }: { side: InjuryInfo[]; name: string }) {
  if (side.length === 0) return null;
  return (
    <div className="card p-4">
      <h3 className="mb-3 font-semibold">{name}</h3>
      <ul className="flex flex-col gap-2">
        {side.map((p, i) => (
          <li key={i} className="rounded bg-[var(--color-surface-light)] px-3 py-2 text-sm">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-medium">{p.player_name}</span>
              {p.duration_days != null && (
                <span className="shrink-0 text-xs text-[var(--color-text-dim)]">
                  out ~{p.duration_days}d
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-[var(--color-text-dim)]">
              <span>
                {[p.position, p.injury].filter(Boolean).join(" · ") || "Injury"}
              </span>
              {p.expected_return && <span className="shrink-0">returns {p.expected_return}</span>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}