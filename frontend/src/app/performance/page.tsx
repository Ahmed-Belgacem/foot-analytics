"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchModelPerformance } from "@/lib/api";
import { confidenceTone } from "@/lib/predictions";
import type { ModelPerformance, ModelPerformanceRow } from "@/lib/types";
import ConfidenceFilter from "@/components/ConfidenceFilter";

const PICK_LABEL: Record<string, string> = {
  H: "Home win",
  D: "Draw",
  A: "Away win",
};

function pct(v?: number | null) {
  return v == null ? "—" : `${(v * 100).toFixed(1)}%`;
}

function num(v?: number | null, digits = 4) {
  return v == null ? "—" : v.toFixed(digits);
}

function outcome(home: number, away: number): "H" | "D" | "A" {
  return home > away ? "H" : home < away ? "A" : "D";
}

function pickColor(pick: string) {
  return pick === "H"
    ? "text-[#ff7386]"
    : pick === "D"
      ? "text-[var(--color-text)]"
      : "text-[var(--color-text-dim)]";
}

function brierOf(r: ModelPerformanceRow) {
  const res = outcome(r.home_goals, r.away_goals);
  const { home, draw, away } = r.probs;
  return (
    (home - (res === "H" ? 1 : 0)) ** 2 +
    (draw - (res === "D" ? 1 : 0)) ** 2 +
    (away - (res === "A" ? 1 : 0)) ** 2
  );
}

function logLossOf(r: ModelPerformanceRow) {
  const res = outcome(r.home_goals, r.away_goals);
  const p = res === "H" ? r.probs.home : res === "D" ? r.probs.draw : r.probs.away;
  return -Math.log(Math.max(p, 1e-9));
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

export default function PerformancePage() {
  const [data, setData] = useState<ModelPerformance | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [minConfidence, setMinConfidence] = useState(0);

  useEffect(() => {
    let alive = true;
    setError(null);
    fetchModelPerformance(500)
      .then((d) => alive && setData(d))
      .catch((e) =>
        alive && setError(e instanceof Error ? e.message : "Failed to load model performance")
      );
    return () => {
      alive = false;
    };
  }, []);

  const rows = data?.rows ?? [];
  const hasConfidence = useMemo(
    () => rows.some((r) => typeof r.confidence === "number"),
    [rows]
  );
  const maxConfidence = useMemo(() => {
    const raw = rows.reduce((m, r) => Math.max(m, r.confidence ?? 0), 0);
    return Math.max(20, Math.ceil(raw / 5) * 5);
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter((r) =>
        minConfidence === 0 || !hasConfidence ? true : (r.confidence ?? -1) >= minConfidence
      ),
    [rows, minConfidence, hasConfidence]
  );

  const n = filtered.length;
  const correct = filtered.filter((r) => r.correct).length;
  const accuracy = n ? correct / n : null;
  const brier = n ? filtered.reduce((s, r) => s + brierOf(r), 0) / n : null;
  const logLoss = n ? filtered.reduce((s, r) => s + logLossOf(r), 0) / n : null;

  const byPick = (["H", "D", "A"] as const).map((pick) => {
    const items = filtered.filter((r) => r.pick === pick);
    const hits = items.filter((r) => r.correct).length;
    return { pick, count: items.length, correct: hits, accuracy: items.length ? hits / items.length : null };
  });

  return (
    <div>
      <div className="mb-8">
        <p className="eyebrow">
          {data?.season ? `${data.season} season` : "Model record"}
        </p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
          Model performance
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-dim)]">
          Stored pre-match 1X2 predictions compared with the actual results —
          an out-of-sample record, graded after every match.
        </p>
      </div>

      {error && (
        <div className="mb-6 border border-[var(--color-brand)]/40 bg-[var(--color-brand)]/10 p-4 text-sm text-[#ff8b9b]">
          {error} — is the backend running on port 8000?
        </div>
      )}

      {data && (
        <>
          {hasConfidence && (
            <ConfidenceFilter
              label="Minimum confidence"
              value={minConfidence}
              onChange={setMinConfidence}
              min={0}
              max={maxConfidence}
              filtered={n}
              total={rows.length}
            />
          )}

          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard
              label="Win rate"
              value={pct(accuracy)}
              hint={
                minConfidence > 0
                  ? `${correct} correct of ${n} · all games ${pct(data.accuracy)}`
                  : `${correct} correct of ${n}`
              }
            />
            <StatCard label="Brier score" value={num(brier)} hint="lower is better (0–2)" />
            <StatCard label="Log loss" value={num(logLoss)} hint="lower is better" />
          </div>

          <div className="card mb-6 overflow-hidden">
            <h2 className="border-b border-[var(--color-border)] px-4 py-3 text-sm font-semibold">
              By model pick
            </h2>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-text-dim)]">
                  <th className="py-2 pl-4 pr-2">Pick</th>
                  <th className="py-2 text-right">Predictions</th>
                  <th className="py-2 text-right">Correct</th>
                  <th className="py-2 pr-4 text-right">Win rate</th>
                </tr>
              </thead>
              <tbody>
                {byPick.map((o) => (
                  <tr
                    key={o.pick}
                    className="border-b border-[var(--color-border)]/40 last:border-0"
                  >
                    <td className={`py-2 pl-4 pr-2 font-medium ${pickColor(o.pick)}`}>
                      {PICK_LABEL[o.pick]}
                    </td>
                    <td className="py-2 text-right text-[var(--color-text-dim)]">{o.count}</td>
                    <td className="py-2 text-right">{o.correct}</td>
                    <td className="py-2 pr-4 text-right font-mono">{pct(o.accuracy)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length > 0 ? (
            <div className="card overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-text-dim)]">
                    <th className="py-2 pl-4 pr-2">Date</th>
                    <th className="py-2 pr-2">Fixture</th>
                    <th className="py-2 text-center">Score</th>
                    <th className="py-2 pr-2">Model pick</th>
                    <th className="py-2 text-center">Confidence</th>
                    <th className="py-2 pr-4 text-right">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => {
                    const actual = outcome(r.home_goals, r.away_goals);
                    return (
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
                        <td className={`py-2 pr-2 whitespace-nowrap font-medium ${pickColor(r.pick)}`}>
                          {PICK_LABEL[r.pick]}
                        </td>
                        <td className="py-2 text-center whitespace-nowrap">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${confidenceTone(
                              r.confidence
                            )}`}
                          >
                            {r.confidence ?? "—"}
                          </span>
                        </td>
                        <td className="py-2 pr-4 text-right whitespace-nowrap">
                          {r.correct ? (
                            <span className="text-[var(--color-brand-bright)]">✓ {PICK_LABEL[actual]}</span>
                          ) : (
                            <span className="text-[var(--color-text-dim)]">✗ {PICK_LABEL[actual]}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card p-6 text-sm text-[var(--color-text-dim)]">
              {rows.length === 0
                ? "No finished matches with a stored prediction for this season yet."
                : `No games at confidence ≥ ${minConfidence}. Lower the filter to see more.`}
            </div>
          )}

          <p className="mt-4 text-xs text-[var(--color-text-dim)]">
            Drag the confidence filter to see how the win rate changes with the model&apos;s
            certainty. Only matches predicted before kickoff are shown, so this is an out-of-sample
            record. Small samples are noisy — treat the top of the range with caution.
          </p>
        </>
      )}
    </div>
  );
}
