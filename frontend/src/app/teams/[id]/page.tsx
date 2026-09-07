"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { fetchTeam } from "@/lib/api";
import { allSeasons, DEFAULT_SEASON } from "@/lib/seasons";
import type { TeamProfile } from "@/lib/types";

const SEASONS = allSeasons();

function fmtDate(d: string): string {
  return new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function FormBadges({ form }: { form: string[] }) {
  if (!form.length) return <span className="text-sm text-[var(--color-text-dim)]">—</span>;
  return (
    <div className="flex gap-1">
      {form.map((r, i) => (
        <span
          key={i}
          className={`flex h-6 w-6 items-center justify-center rounded text-xs font-bold text-white ${
            r === "W" ? "bg-emerald-500" : r === "D" ? "bg-slate-400" : "bg-rose-500"
          }`}
        >
          {r}
        </span>
      ))}
    </div>
  );
}

function RecordGrid({
  title,
  rec,
}: {
  title: string;
  rec: TeamProfile["record"] | TeamProfile["home_record"];
}) {
  return (
    <div className="card p-4">
      <h3 className="mb-2 text-sm font-semibold text-[var(--color-brand)]">{title}</h3>
      <div className="grid grid-cols-3 gap-y-2 text-center">
        <Stat label="Played" value={rec.played} />
        <Stat label="Won" value={rec.won} green />
        <Stat label="Drawn" value={rec.drawn} />
        <Stat label="Lost" value={rec.lost} red />
        <Stat label="GF" value={rec.goals_for} />
        <Stat label="GA" value={rec.goals_against} />
      </div>
      {"points" in rec && (
        <div className="mt-2 flex justify-between border-t border-[var(--color-border)]/40 pt-2 text-sm">
          <span className="text-[var(--color-text-dim)]">
            GD {rec.goal_difference > 0 ? "+" : ""}
            {rec.goal_difference}
          </span>
          <span className="font-semibold">{rec.points} pts</span>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, green, red }: { label: string; value: number; green?: boolean; red?: boolean }) {
  return (
    <div>
      <div className={`text-lg font-semibold ${green ? "text-emerald-400" : red ? "text-rose-400" : ""}`}>
        {value}
      </div>
      <div className="text-xs text-[var(--color-text-dim)]">{label}</div>
    </div>
  );
}

export default function TeamPage() {
  const { id } = useParams<{ id: string }>();
  const [season, setSeason] = useState(DEFAULT_SEASON);
  const [data, setData] = useState<TeamProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setError(null);
    setData(null);
    fetchTeam(id, season)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e instanceof Error ? e.message : "Failed to load team"));
    return () => {
      alive = false;
    };
  }, [id, season]);

  if (error) {
    return (
      <div className="rounded border border-rose-500/50 bg-rose-500/10 p-4 text-sm">
        {error} — is the backend running on port 8000?
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-[var(--color-text-dim)]">Loading team…</div>;
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{data.team.name}</h1>
          <p className="text-sm text-[var(--color-text-dim)]">
            {data.season} season
            {data.position != null && (
              <span className="ml-2 rounded bg-[var(--color-surface-light)] px-2 py-0.5">
                {data.position}. place
              </span>
            )}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-[var(--color-text-dim)]">Season</span>
          <select
            value={season}
            onChange={(e) => setSeason(e.target.value)}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface-light)] px-3 py-1.5 text-sm font-medium"
          >
            {SEASONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mb-6 card flex items-center justify-between p-4">
        <div>
          <div className="text-xs uppercase tracking-wide text-[var(--color-text-dim)]">Current form</div>
          <FormBadges form={data.form} />
        </div>
        {"points_per_game" in data.record && (
          <div className="text-right">
            <div className="text-xs uppercase tracking-wide text-[var(--color-text-dim)]">
              Points / game
            </div>
            <div className="text-xl font-semibold">{data.record.points_per_game}</div>
          </div>
        )}
      </div>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <RecordGrid title="Overall" rec={data.record} />
        <RecordGrid title="Home" rec={data.home_record} />
        <RecordGrid title="Away" rec={data.away_record} />
      </div>

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-semibold text-[var(--color-brand)]">Recent results</h2>
        {data.recent_results.length === 0 ? (
          <div className="card p-4 text-sm text-[var(--color-text-dim)]">
            No finished matches for this season yet.
          </div>
        ) : (
          <div className="card divide-y divide-[var(--color-border)]/40">
            {data.recent_results.map((r) => (
              <Link
                key={r.match_id}
                href={`/matches/${r.match_id}`}
                className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-[var(--color-surface-light)]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded text-xs font-bold text-white ${
                      r.result === "W" ? "bg-emerald-500" : r.result === "D" ? "bg-slate-400" : "bg-rose-500"
                    }`}
                  >
                    {r.result}
                  </span>
                  <span>
                    {r.home ? `${data.team.name} ${r.goals_for}–${r.goals_against} ${r.opponent}` : `${r.opponent} ${r.goals_against}–${r.goals_for} ${data.team.name}`}
                  </span>
                </div>
                <span className="text-xs text-[var(--color-text-dim)]">{fmtDate(r.date)}</span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {data.upcoming.length > 0 && (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-[var(--color-brand)]">Upcoming fixtures</h2>
          <div className="card divide-y divide-[var(--color-border)]/40">
            {data.upcoming.map((u) => (
              <Link
                key={u.match_id}
                href={`/matches/${u.match_id}`}
                className="flex items-center justify-between px-4 py-3 text-sm transition-colors hover:bg-[var(--color-surface-light)]"
              >
                <span>
                  {u.is_home ? (
                    <>
                      <strong>{data.team.name}</strong> vs {u.opponent}
                    </>
                  ) : (
                    <>
                      {u.opponent} vs <strong>{data.team.name}</strong>
                    </>
                  )}
                </span>
                <span className="text-xs text-[var(--color-text-dim)]">{fmtDate(u.date)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}