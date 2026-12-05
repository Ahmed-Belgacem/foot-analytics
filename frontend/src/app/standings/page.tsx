"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchCurrentStandings } from "@/lib/api";
import type { StandingsData } from "@/lib/types";

export default function StandingsPage() {
  const [data, setData] = useState<StandingsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    fetchCurrentStandings()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Failed to load standings"));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      {data && (
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Premier League standings</h1>
          <p className="text-sm text-[var(--color-text-dim)]">
            {data.season} season · table computed from the finished results in our database.
          </p>
        </div>
      )}

      {error && (
        <div className="mb-6 rounded border border-rose-500/50 bg-rose-500/10 p-4 text-sm">
          {error} — is the backend running on port 8000?
        </div>
      )}

      {data && data.rows.length > 0 && (
        <div className="card overflow-hidden">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-left text-xs text-[var(--color-text-dim)]">
                <th className="py-2 pl-4 pr-2">#</th>
                <th className="py-2 pr-2">Team</th>
                <th className="py-2 text-center">P</th>
                <th className="py-2 text-center">W</th>
                <th className="py-2 text-center">D</th>
                <th className="py-2 text-center">L</th>
                <th className="py-2 text-right">GF</th>
                <th className="py-2 text-right">GA</th>
                <th className="py-2 text-right">GD</th>
                <th className="py-2 pr-4 text-right">Pts</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr
                  key={r.team_id}
                  className="border-b border-[var(--color-border)]/40 last:border-0 hover:bg-[var(--color-surface-light)]"
                >
                  <td
                    className={`py-2 pl-4 pr-2 font-mono text-xs ${
                      r.position <= 4
                        ? "font-semibold text-emerald-700 dark:text-emerald-400"
                        : r.position <= 6
                          ? "text-sky-700 dark:text-sky-400"
                          : r.position >= 18
                            ? "text-rose-600 dark:text-rose-400"
                            : "text-[var(--color-text-dim)]"
                    }`}
                  >
                    {r.position}
                  </td>
                  <td className="py-2 pr-2">
                    <Link href={`/teams/${r.team_id}`} className="font-medium hover:text-[var(--color-brand)]">
                      {r.team_name}
                    </Link>
                  </td>
                  <td className="py-2 text-center text-[var(--color-text-dim)]">{r.played}</td>
                  <td className="py-2 text-center">{r.won}</td>
                  <td className="py-2 text-center">{r.drawn}</td>
                  <td className="py-2 text-center">{r.lost}</td>
                  <td className="py-2 text-right">{r.goals_for}</td>
                  <td className="py-2 text-right">{r.goals_against}</td>
                  <td className={`py-2 text-right font-mono ${r.goal_difference > 0 ? "text-emerald-700 dark:text-emerald-400" : r.goal_difference < 0 ? "text-rose-600 dark:text-rose-400" : ""}`}>
                    {r.goal_difference > 0 ? "+" : ""}
                    {r.goal_difference}
                  </td>
                  <td className="py-2 pr-4 text-right font-semibold">{r.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.rows.length === 0 && (
        <div className="card p-6 text-sm text-[var(--color-text-dim)]">
          No matches played this season yet. Check back after the first round.
        </div>
      )}

      <p className="mt-4 text-xs text-[var(--color-text-dim)]">
        Green = Champions League, sky = Europa, red = relegation zone.
      </p>
    </div>
  );
}