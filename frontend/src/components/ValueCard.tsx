import type { MatchValue, ValuePick, OverUnderValue } from "@/lib/types";

interface Props {
  value: MatchValue;
  homeTeam: string;
  awayTeam: string;
}

function pct(x?: number | null): string {
  return x == null ? "—" : `${(x * 100).toFixed(0)}%`;
}

function ev(x?: number | null): string {
  return x == null ? "—" : `${x > 0 ? "+" : ""}${x.toFixed(1)}%`;
}

function ValueRow({ pick, homeTeam, awayTeam }: { pick: ValuePick; homeTeam: string; awayTeam: string }) {
  const label =
    pick.outcome === "home" ? homeTeam : pick.outcome === "away" ? awayTeam : "Draw";
  const labelFull =
    pick.outcome === "home" ? `${homeTeam} to win` : pick.outcome === "away" ? `${awayTeam} to win` : "Draw";
  return (
    <div
      className={`flex items-center justify-between rounded px-3 py-2 text-sm ${
        pick.value ? "bg-[var(--color-brand)]/10 ring-1 ring-[var(--color-brand)]/40" : "bg-[var(--color-surface-light)]"
      }`}
    >
      <div className="flex-1">
        <div className="font-medium">{labelFull}</div>
        <div className="text-xs text-[var(--color-text-dim)]">
          {pick.bookmaker ?? "—"} @ {pick.decimal_odds?.toFixed(2) ?? "—"}
          {pick.value && (
            <span className="ml-1 rounded bg-[var(--color-brand)]/20 px-1 text-[var(--color-brand-bright)]">value</span>
          )}
        </div>
      </div>
      <div className="mx-2 hidden text-right text-xs text-[var(--color-text-dim)] sm:block">
        <div>model {pct(pick.model_prob)}</div>
        <div>fair {pick.fair_odds?.toFixed(2) ?? "—"}</div>
      </div>
      <div
        className={`w-20 text-right font-semibold ${
          (pick.ev_percent ?? 0) > 0 ? "text-[var(--color-brand-bright)]" : "text-[var(--color-text-dim)]"
        }`}
      >
        {ev(pick.ev_percent)}
      </div>
    </div>
  );
}

function OverUnderRow({ label, side }: { label: string; side?: OverUnderValue }) {
  if (!side) return null;
  return (
    <div
      className={`flex items-center justify-between rounded px-3 py-2 text-sm ${
        side.value ? "bg-[var(--color-brand)]/10 ring-1 ring-[var(--color-brand)]/40" : "bg-[var(--color-surface-light)]"
      }`}
    >
      <div className="flex-1">
        <div className="font-medium">{label} 2.5 goals</div>
        <div className="text-xs text-[var(--color-text-dim)]">
          {side.bookmaker ?? "—"} @ {side.decimal_odds?.toFixed(2) ?? "—"}
          {side.value && (
            <span className="ml-1 rounded bg-[var(--color-brand)]/20 px-1 text-[var(--color-brand-bright)]">value</span>
          )}
        </div>
      </div>
      <div className="mx-2 hidden text-right text-xs text-[var(--color-text-dim)] sm:block">
        model {pct(side.prob)}
      </div>
      <div
        className={`w-20 text-right font-semibold ${
          (side.ev_percent ?? 0) > 0 ? "text-[var(--color-brand-bright)]" : "text-[var(--color-text-dim)]"
        }`}
      >
        {ev(side.ev_percent)}
      </div>
    </div>
  );
}

export default function ValueCard({ value, homeTeam, awayTeam }: Props) {
  const picks = value.picks ?? [];
  const ou = value.over_under;
  const anyValue =
    picks.some((p) => p.value) || (ou?.over?.value ?? false) || (ou?.under?.value ?? false);

  return (
    <div className="card p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-[var(--color-brand-bright)]">Value check</h2>
        <span
          className={`rounded px-2 py-0.5 text-xs font-medium ${
            anyValue ? "bg-[var(--color-brand)]/20 text-[var(--color-brand-bright)]" : "bg-[var(--color-surface-light)] text-[var(--color-text-dim)]"
          }`}
        >
          {anyValue ? "positive EV found" : "no positive EV"}
        </span>
      </div>
      <div className="space-y-2">
        {picks.map((p) => (
          <ValueRow key={p.outcome} pick={p} homeTeam={homeTeam} awayTeam={awayTeam} />
        ))}
        {ou?.over && <OverUnderRow label="Over" side={ou.over} />}
        {ou?.under && <OverUnderRow label="Under" side={ou.under} />}
      </div>
      <p className="mt-4 text-xs text-[var(--color-text-dim)]">
        EV = model probability × best decimal odds − 1 at the best available price across our
        snapshot bookmakers. {ou && "Model uses stored prediction; odds are the current snapshot."}
      </p>
    </div>
  );
}