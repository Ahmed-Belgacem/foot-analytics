import type { Odds } from "@/lib/types";

interface Props {
  odds: Odds[];
}

function fmt(o?: number | null): string {
  return o != null ? o.toFixed(2) : "—";
}

export default function OddsComparison({ odds }: Props) {
  if (!odds.length) {
    return (
      <div className="card p-4 text-sm text-[var(--color-text-dim)]">
        No odds data for this match.
      </div>
    );
  }
  return (
    <table className="w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-dim)]">
          <th className="py-2 pr-2 text-left font-medium">Bookmaker</th>
          <th className="py-2 text-right font-medium">Home</th>
          <th className="py-2 text-right font-medium">Draw</th>
          <th className="py-2 text-right font-medium">Away</th>
          <th className="py-2 pl-2 text-right font-medium">O/U 2.5</th>
        </tr>
      </thead>
      <tbody>
        {odds.map((o) => (
          <tr key={o.id} className="border-b border-[var(--color-border)]/40">
            <td className="py-2 pr-2 capitalize">{o.bookmaker.replace("_", " ")}</td>
            <td className="py-2 text-right">{fmt(o.home_win)}</td>
            <td className="py-2 text-right">{fmt(o.draw)}</td>
            <td className="py-2 text-right">{fmt(o.away_win)}</td>
            <td className="py-2 pl-2 text-right text-xs text-[var(--color-text-dim)]">
              {fmt(o.over_2_5)} / {fmt(o.under_2_5)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}