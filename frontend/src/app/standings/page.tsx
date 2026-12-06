"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchCurrentStandings } from "@/lib/api";
import type { StandingsData } from "@/lib/types";
import TeamBadge from "@/components/TeamBadge";

function zoneClass(position: number): string {
  if (position <= 4) return "border-[var(--color-brand)]";
  if (position <= 6) return "border-white/35";
  if (position >= 18) return "border-[#6b454c]";
  return "border-transparent";
}

function positionClass(position: number): string {
  if (position <= 4) return "font-semibold text-[var(--color-brand-bright)]";
  if (position <= 6) return "text-[var(--color-text)]";
  if (position >= 18) return "text-[var(--color-text-dim)]";
  return "text-[var(--color-text-dim)]";
}

export default function StandingsPage() {
  const [data, setData] = useState<StandingsData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    fetchCurrentStandings()
      .then((d) => alive && setData(d))
      .catch(
        (e) =>
          alive &&
          setError(
            e instanceof Error ? e.message : "Failed to load standings"
          )
      );
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div>
      <div className="mb-8">
        <p className="eyebrow">
          Premier League{data?.season ? ` · ${data.season}` : ""}
        </p>
        <h1 className="mt-3 font-display text-4xl font-medium tracking-[-0.04em] sm:text-5xl">
          Standings
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--color-text-dim)]">
          The table computed from the finished results in our database — not a
          mirrored league feed.
        </p>
      </div>

      {error && (
        <div className="mb-6 border border-[var(--color-brand)]/40 bg-[var(--color-brand)]/10 p-4 text-sm text-[#ff8b9b]">
          {error} — is the backend running on port 8000?
        </div>
      )}

      {data && data.rows.length > 0 && (
        <div className="overflow-x-auto border border-[var(--color-rule)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-[var(--color-rule)] text-left text-[10px] uppercase tracking-[0.18em] text-[var(--color-text-dim)]">
                <th className="py-3 pl-4 pr-2 font-medium">#</th>
                <th className="py-3 pr-2 font-medium">Team</th>
                <th className="py-3 text-center font-medium">P</th>
                <th className="py-3 text-center font-medium">W</th>
                <th className="py-3 text-center font-medium">D</th>
                <th className="py-3 text-center font-medium">L</th>
                <th className="py-3 text-right font-medium">GF</th>
                <th className="py-3 text-right font-medium">GA</th>
                <th className="py-3 text-right font-medium">GD</th>
                <th className="py-3 pr-4 text-right font-medium">Pts</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr
                  key={r.team_id}
                  className="border-b border-[var(--color-rule)]/60 transition-colors last:border-0 hover:bg-[var(--color-surface-light)]"
                >
                  <td
                    className={`border-l-2 py-3 pl-4 pr-2 tabular text-xs ${zoneClass(
                      r.position
                    )} ${positionClass(r.position)}`}
                    title={
                      r.position <= 4
                        ? "Champions League"
                        : r.position <= 6
                          ? "Europa League"
                          : r.position >= 18
                            ? "Relegation zone"
                            : undefined
                    }
                  >
                    {r.position}
                  </td>
                  <td className="py-3 pr-2">
                    <Link
                      href={`/teams/${r.team_id}`}
                      className="flex items-center gap-2.5 font-medium transition-colors hover:text-[var(--color-brand-bright)]"
                    >
                      <TeamBadge name={r.team_name} size="sm" />
                      <span className="truncate">{r.team_name}</span>
                    </Link>
                  </td>
                  <td className="py-3 text-center tabular text-[var(--color-text-dim)]">
                    {r.played}
                  </td>
                  <td className="py-3 text-center tabular">{r.won}</td>
                  <td className="py-3 text-center tabular">{r.drawn}</td>
                  <td className="py-3 text-center tabular">{r.lost}</td>
                  <td className="py-3 text-right tabular">{r.goals_for}</td>
                  <td className="py-3 text-right tabular text-[var(--color-text-dim)]">
                    {r.goals_against}
                  </td>
                  <td
                    className={`py-3 text-right tabular ${
                      r.goal_difference > 0
                        ? "text-[var(--color-brand-bright)]"
                        : r.goal_difference < 0
                          ? "text-[var(--color-text-dim)]"
                          : "text-[var(--color-text)]"
                    }`}
                  >
                    {r.goal_difference > 0 ? "+" : ""}
                    {r.goal_difference}
                  </td>
                  <td className="py-3 pr-4 text-right font-semibold tabular">
                    {r.points}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.rows.length === 0 && (
        <div className="border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-dim)]">
          No matches played this season yet. Check back after the first round.
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-[var(--color-text-dim)]">
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-0.5 bg-[var(--color-brand)]" />
          Champions League
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-0.5 bg-white/35" />
          Europa League
        </span>
        <span className="flex items-center gap-2">
          <span className="h-2.5 w-0.5 bg-[#6b454c]" />
          Relegation
        </span>
      </div>
    </div>
  );
}
