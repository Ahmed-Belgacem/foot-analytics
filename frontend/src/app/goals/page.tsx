"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchGoalsPerformance } from "@/lib/api";
import type { GoalsPerformance, GoalsPerformanceRow } from "@/lib/types";
import ConfidenceFilter from "@/components/ConfidenceFilter";

function pct(v?: number | null) {
  return v == null ? "—" : `${(v * 100).toFixed(1)}%`;
}

function num(v?: number | null, digits = 2) {
  return v == null ? "—" : v.toFixed(digits);
}

function signed(v?: number | null, digits = 2) {
  if (v == null) return "—";
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}`;
}

function ouStats(rows: GoalsPerformanceRow[]) {
  let correct = 0;
  let overCount = 0;
  let overCorrect = 0;
  let underCount = 0;
  let underCorrect = 0;

  for (const r of rows) {
    if (r.correct) correct += 1;
    if (r.pick === "over") {
      overCount += 1;
      if (r.correct) overCorrect += 1;
    } else {
      underCount += 1;
      if (r.correct) underCorrect += 1;
    }
  }

  const acc = (c: number, t: number) => (t ? c / t : null);
  const total = rows.length;
  return {
    total,
    correct,
    accuracy: acc(correct, total),
    over: { count: overCount, correct: overCorrect, accuracy: acc(overCorrect, overCount) },
    under: { count: underCount, correct: underCorrect, accuracy: acc(underCorrect, underCount) },
    actualOver: rows.filter((r) => r.actual === "over").length,
  };
}

function xgStats(rows: GoalsPerformanceRow[]) {
  let abs = 0;
  let bias = 0;
  let within = 0;

  for (const r of rows) {
    abs += Math.abs(r.total_error);
    bias += r.total_error;
    if (r.within_1) within += 1;
  }

  const n = rows.length;
  return {
    mae: n ? abs / n : null,
    bias: n ? bias / n : null,
    within1: n ? within / n : null,
  };
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="card p-4">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 tabular font-display text-3xl font-light tracking-[-0.03em]">
        {value}
      </p>
      {hint && (
        <p className="mt-1 text-xs text-[var(--color-text-dim)]">{hint}</p>
      )}
    </div>
  );
}

export default function GoalsPage() {
  const [data, setData] = useState<GoalsPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minProbability, setMinProbability] = useState(50);

  useEffect(() => {
    let alive = true;
    setError(null);
    fetchGoalsPerformance(500)
      .then((d) => alive && setData(d))
      .catch((e) =>
        alive && setError(e instanceof Error ? e.message : "Failed to load goals performance")
      );
    return () => {
      alive = false;
    };
  }, []);

  const rows = data?.rows ?? [];
  const maxProbability = useMemo(() => {
    const raw = rows.reduce(
      (m, r) => Math.max(m, Math.max(r.over_prob ?? 0, r.under_prob ?? 0) * 100),
      50
    );
    return Math.min(100, Math.max(60, Math.ceil(raw)));
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) => Math.max(r.over_prob ?? 0, r.under_prob ?? 0) * 100 >= minProbability
      ),
    [rows, minProbability]
  );

  const ou = ouStats(filtered);
  const xg = xgStats(filtered);

  return (
    <div>
      <div className="mb-8">
        <p className="eyebrow">
          {data?.season ? `${data.season} season` : "Goals & xG"}
        </p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
          Goals &amp; xG performance
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-dim)]">
          Stored pre-match Over/Under 2.5 and expected-goals predictions compared
          with the actual results.
        </p>
      </div>

      {error && (
        <div className="mb-6 border border-[var(--color-brand)]/40 bg-[var(--color-brand)]/10 p-4 text-sm text-[#ff8b9b]">
          {error} — is the backend running on port 8000?
        </div>
      )}

      {data && (
        <>
          {rows.length > 0 && (
            <ConfidenceFilter
              label="Minimum O/U pick probability"
              value={minProbability}
              onChange={setMinProbability}
              min={50}
              max={maxProbability}
              filtered={filtered.length}
              total={rows.length}
            />
          )}

          <h2 className="eyebrow mb-3">
            Over/Under 2.5
          </h2>
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label="O/U win rate"
              value={pct(ou.accuracy)}
              hint={`${ou.correct} correct of ${ou.total}`}
            />
            <StatCard
              label="Over picks"
              value={pct(ou.over.accuracy)}
              hint={`${ou.over.correct}/${ou.over.count} correct`}
            />
            <StatCard
              label="Under picks"
              value={pct(ou.under.accuracy)}
              hint={`${ou.under.correct}/${ou.under.count} correct`}
            />
          </div>

          <h2 className="eyebrow mb-3">
            Expected goals (xG)
          </h2>
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="MAE (total)" value={num(xg.mae)} hint="mean absolute error, goals" />
            <StatCard label="Bias (total)" value={signed(xg.bias)} hint="+ = over-predicting" />
            <StatCard
              label="Within ±1 goal"
              value={pct(xg.within1)}
              hint="predicted vs actual total"
            />
          </div>

          <p className="mb-3 text-xs text-[var(--color-text-dim)]">
            Actual results in view: {ou.actualOver} over 2.5 · {ou.total - ou.actualOver} under 2.5.
          </p>

          {filtered.length > 0 ? (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-text-dim)]">
                    <th className="py-2 pl-4 pr-2">Date</th>
                    <th className="py-2 pr-2">Fixture</th>
                    <th className="py-2 text-center">Score</th>
                    <th className="py-2 pr-2">O/U 2.5 pick</th>
                    <th className="py-2 text-center">Result</th>
                    <th className="py-2 text-center">xG (H–A)</th>
                    <th className="py-2 pr-4 text-right">xG err</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr
                      key={r.match_id}
                      className="border-b border-[var(--color-border)]/40 last:border-0 hover:bg-[var(--color-surface-light)]"
                    >
                      <td className="py-2 pl-4 pr-2 whitespace-nowrap text-xs text-[var(--color-text-dim)]">
                        {new Date(r.date).toLocaleDateString("en-GB", {
                          day: "2-digit",
                          month: "short",
                        })}
                      </td>
                      <td className="py-2 pr-2">
                        <Link
                          href={`/matches/${r.match_id}`}
                          className="font-medium hover:text-[var(--color-brand-bright)]"
                        >
                          {r.home} v {r.away}
                        </Link>
                      </td>
                      <td className="py-2 text-center font-mono whitespace-nowrap">
                        {r.home_goals}–{r.away_goals}
                      </td>
                      <td className="py-2 pr-2 whitespace-nowrap">
                        <span
                          className={
                            r.pick === "over"
                              ? "font-medium text-[#ff7386]"
                              : "font-medium text-[var(--color-text-dim)]"
                          }
                        >
                          {r.pick === "over" ? "Over" : "Under"}
                        </span>
                        <span className="ml-2 font-mono text-xs text-[var(--color-text-dim)]">
                          {pct(r.pick === "over" ? r.over_prob : r.under_prob)}
                        </span>
                      </td>
                      <td className="py-2 text-center whitespace-nowrap">
                        {r.correct ? (
                          <span className="text-[var(--color-brand-bright)]">
                            ✓ {r.actual === "over" ? "Over" : "Under"}
                          </span>
                        ) : (
                          <span className="text-[var(--color-text-dim)]">
                            ✗ {r.actual === "over" ? "Over" : "Under"}
                          </span>
                        )}
                      </td>
                      <td className="py-2 text-center font-mono text-xs whitespace-nowrap">
                        {r.expected_home_goals.toFixed(2)}–{r.expected_away_goals.toFixed(2)}
                      </td>
                      <td
                        className={`py-2 pr-4 text-right font-mono text-xs whitespace-nowrap ${
                          Math.abs(r.total_error) <= 0.5
                            ? "text-[var(--color-text)]"
                            : Math.abs(r.total_error) <= 1
                              ? "text-[var(--color-text-dim)]"
                              : "text-[#ff7386]"
                        }`}
                      >
                        {signed(r.total_error)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card p-6 text-sm text-[var(--color-text-dim)]">
              {rows.length === 0
                ? "No finished matches with a stored prediction for this season yet."
                : `No games at O/U probability ≥ ${minProbability}%. Lower the filter to see more.`}
            </div>
          )}

          <p className="mt-4 text-xs text-[var(--color-text-dim)]">
            O/U 2.5 uses the stored over/under probabilities (Over = 3+ goals, no pushes). The
            filter uses the model&apos;s probability for the Over/Under side it picked. xG error is
            predicted total minus actual total; ±1 counts matches within one goal of the actual
            total.
          </p>
        </>
      )}
    </div>
  );
}
