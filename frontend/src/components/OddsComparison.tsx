import type { Odds } from "@/lib/types";

interface Props {
  odds: Odds[];
}

function fmt(o?: number | null): string {
  return o != null ? o.toFixed(2) : "—";
}

/** Best (highest) price per column, and the bookmaker offering it. */
function bestPrices(odds: Odds[]) {
  const best: Record<string, { price: number; book: string }> = {};
  for (const o of odds) {
    for (const key of ["home_win", "draw", "away_win", "over_2_5", "under_2_5"] as const) {
      const price = o[key] as number | null | undefined;
      if (!price || price <= 1) continue;
      if (!best[key] || price > best[key].price) {
        best[key] = { price, book: o.bookmaker };
      }
    }
  }
  return best;
}

/** Overround (bookmaker margin): sum of implied probs − 1, in %. Below 1.05 = sharp. */
function margin(o: Odds): number | null {
  const prices = [o.home_win, o.draw, o.away_win];
  const valid = prices.filter((p): p is number => typeof p === "number" && p > 1);
  if (valid.length !== 3) return null;
  const implied = valid.reduce((s, p) => s + 1 / p, 0);
  return implied - 1;
}

function isBest(best: number | undefined, o?: number | null): boolean {
  return o != null && best != null && o >= best;
}

export default function OddsComparison({ odds }: Props) {
  if (!odds.length) {
    return (
      <div className="p-4 text-sm text-[var(--color-text-dim)]">
        No odds data for this match.
      </div>
    );
  }

  const best = bestPrices(odds);

  const bestLabels: Record<string, string> = {
    home_win: "Home",
    draw: "Draw",
    away_win: "Away",
    over_2_5: "Over 2.5",
    under_2_5: "Under 2.5",
  };

  return (
    <div className="space-y-3">
      {/* Best-price summary strip */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 rounded bg-[var(--color-surface-light)] px-3 py-2 text-xs text-[var(--color-text-dim)]">
        <span className="font-medium text-[var(--color-text)]">Best price:</span>
        {Object.keys(bestLabels).map((key) => {
          const b = best[key];
          if (!b) return null;
          return (
            <span key={key}>
              {bestLabels[key]} <b className="text-emerald-700 dark:text-emerald-400">{b.price.toFixed(2)}</b>
              <span className="text-[var(--color-text-dim)]/70"> ({b.book.replace("_", " ")})</span>
            </span>
          );
        })}
        <span className="ml-auto hidden sm:inline">
          Margin = what the book keeps; lower is sharper.
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-[var(--color-border)] text-xs text-[var(--color-text-dim)]">
              <th className="py-2 pr-2 text-left font-medium">Bookmaker</th>
              <th className="py-2 text-right font-medium">Home</th>
              <th className="py-2 text-right font-medium">Draw</th>
              <th className="py-2 text-right font-medium">Away</th>
              <th className="py-2 pl-2 text-right font-medium">O/U 2.5</th>
              <th className="py-2 pl-2 text-right font-medium">Margin</th>
            </tr>
          </thead>
          <tbody>
            {odds.map((o) => {
              const m = margin(o);
              const sharp = m != null && m < 0.06;
              return (
                <tr key={o.id} className="border-b border-[var(--color-border)]/40">
                  <td className="py-2 pr-2 capitalize">
                    {o.bookmaker.replace("_", " ")}
                    {sharp && (
                      <span className="ml-1 rounded bg-sky-500/15 px-1 text-[10px] text-sky-700 dark:text-sky-400">sharp</span>
                    )}
                  </td>
                  <td
                    className={`py-2 text-right ${
                      isBest(best.home_win?.price, o.home_win) ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""
                    }`}
                  >
                    {fmt(o.home_win)}
                  </td>
                  <td
                    className={`py-2 text-right ${
                      isBest(best.draw?.price, o.draw) ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""
                    }`}
                  >
                    {fmt(o.draw)}
                  </td>
                  <td
                    className={`py-2 text-right ${
                      isBest(best.away_win?.price, o.away_win) ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""
                    }`}
                  >
                    {fmt(o.away_win)}
                  </td>
                  <td className="py-2 pl-2 text-right text-xs text-[var(--color-text-dim)]">
                    <span className={isBest(best.over_2_5?.price, o.over_2_5) ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}>
                      {fmt(o.over_2_5)}
                    </span>
                    {" / "}
                    <span className={isBest(best.under_2_5?.price, o.under_2_5) ? "font-semibold text-emerald-700 dark:text-emerald-400" : ""}>
                      {fmt(o.under_2_5)}
                    </span>
                  </td>
                  <td className="py-2 pl-2 text-right text-xs">
                    {m != null ? (
                      <span className={sharp ? "text-emerald-700 dark:text-emerald-400" : "text-[var(--color-text-dim)]"}>
                        {m.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-[var(--color-text-dim)]/60">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[var(--color-text-dim)]">
        Best price is highlighted green. Best-available price per outcome feeds the EV value check above.
      </p>
    </div>
  );
}