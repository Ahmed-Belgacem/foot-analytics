"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchFixtures, fetchSeasons } from "@/lib/api";
import type { Fixture, SeasonInfo } from "@/lib/types";
import DateStrip from "@/components/DateStrip";
import MatchRow from "@/components/MatchRow";

type Tab = "upcoming" | "results";

const TABS: { id: Tab; label: string }[] = [
  { id: "upcoming", label: "Upcoming" },
  { id: "results", label: "Results" },
];

function isoToday(): string {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function dayLabel(iso: string, today: string): string {
  const d = new Date(`${iso}T12:00:00`);
  const base = d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  if (!today) return base;

  const t = new Date(`${today}T12:00:00`);
  const suffix =
    d.getFullYear() === t.getFullYear() ? "" : ` ${d.getFullYear()}`;
  const diff = Math.round((d.getTime() - t.getTime()) / 86_400_000);

  if (diff === 0) return `Today · ${base}${suffix}`;
  if (diff === -1) return `Yesterday · ${base}${suffix}`;
  if (diff === 1) return `Tomorrow · ${base}${suffix}`;
  return `${base}${suffix}`;
}

function SkeletonList() {
  return (
    <div className="mt-8 space-y-6" aria-hidden="true">
      {[0, 1, 2].map((group) => (
        <div key={group}>
          <div className="mb-3 h-5 w-44 animate-pulse rounded bg-[var(--color-surface-light)]" />
          <div className="overflow-hidden rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)]">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex items-center gap-4 border-b border-[var(--color-rule)] px-4 py-3 last:border-0"
              >
                <div className="h-3 w-8 animate-pulse rounded bg-[var(--color-surface-light)]" />
                <div className="ml-auto h-3 w-28 animate-pulse rounded bg-[var(--color-surface-light)]" />
                <div className="h-6 w-8 animate-pulse rounded bg-[var(--color-surface-light)]" />
                <div className="h-3 w-28 animate-pulse rounded bg-[var(--color-surface-light)]" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export default function FixturesPage() {
  const [seasons, setSeasons] = useState<SeasonInfo[]>([]);
  const [season, setSeason] = useState("");
  const [tab, setTab] = useState<Tab>("upcoming");
  const [all, setAll] = useState<Fixture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [selected, setSelected] = useState("");
  const [query, setQuery] = useState("");
  const [today, setToday] = useState("");

  useEffect(() => {
    setToday(isoToday());
  }, []);

  useEffect(() => {
    let alive = true;
    fetchSeasons()
      .then((response) => {
        if (!alive) return;
        setSeasons(response.seasons);
        setSeason(
          (previous) =>
            previous || response.current || response.seasons[0]?.season || ""
        );
      })
      .catch(() => {
        /* the season picker is a nice-to-have; fixtures still load below */
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!season) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setSelected("");
    fetchFixtures(season, "all")
      .then((response) => {
        if (!alive) return;
        setAll(response.matches);
      })
      .catch((e) => {
        if (!alive) return;
        setError(
          e instanceof Error ? e.message : "Failed to load fixtures"
        );
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [season, reload]);

  const statusFiltered = useMemo(() => {
    const list = all.filter((match) =>
      tab === "upcoming"
        ? match.status === "scheduled"
        : match.status === "finished"
    );
    return tab === "results" ? [...list].reverse() : list;
  }, [all, tab]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!normalizedQuery) return statusFiltered;
    return statusFiltered.filter((match) => {
      const home = match.home_team?.name?.toLowerCase() ?? "";
      const away = match.away_team?.name?.toLowerCase() ?? "";
      return home.includes(normalizedQuery) || away.includes(normalizedQuery);
    });
  }, [statusFiltered, normalizedQuery]);

  const groups = useMemo(() => {
    const map = new Map<string, Fixture[]>();
    for (const match of filtered) {
      const bucket = map.get(match.date) ?? [];
      bucket.push(match);
      map.set(match.date, bucket);
    }
    return Array.from(map, ([date, matches]) => ({ date, matches }));
  }, [filtered]);

  const dates = useMemo(() => {
    const counts = new Map<string, number>();
    for (const match of filtered) {
      counts.set(match.date, (counts.get(match.date) ?? 0) + 1);
    }
    return Array.from(counts, ([date, count]) => ({ date, count }));
  }, [filtered]);

  useEffect(() => {
    if (!dates.length) {
      setSelected("");
      return;
    }
    if (dates.some((item) => item.date === selected)) return;

    if (tab === "results") {
      setSelected(dates[0].date);
      return;
    }

    const nextDate =
      dates.find((item) => item.date >= today)?.date ??
      dates[dates.length - 1].date;
    setSelected(nextDate);
  }, [dates, selected, tab, today]);

  const upcomingCount = all.filter(
    (match) => match.status === "scheduled"
  ).length;
  const resultsCount = all.filter(
    (match) => match.status === "finished"
  ).length;

  function jumpTo(date: string) {
    setSelected(date);
    const element = document.getElementById(`day-${date}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow">
            Premier League{season ? ` · ${season}` : ""}
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Fixtures &amp; results
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--color-text-dim)]">
            Every match of the season, grouped by day. Model probabilities are
            attached to fixtures that have a stored prediction.
          </p>
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-dim)]">
          Season
          <select
            value={season}
            onChange={(event) => setSeason(event.target.value)}
            className="rounded-md border border-[var(--color-rule)] bg-[var(--color-surface)] px-3 py-2 text-sm font-medium normal-case tracking-normal text-[var(--color-text)] outline-none focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15"
          >
            {seasons.length === 0 && season ? (
              <option value={season}>{season}</option>
            ) : null}
            {seasons.map((item) => (
              <option key={item.season} value={item.season}>
                {item.season}
                {item.current ? " (current)" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="sticky top-16 z-30 -mx-4 border-y border-[var(--color-rule)] bg-[var(--color-paper)]/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Fixture status"
            className="flex items-center gap-5 text-sm font-semibold"
          >
            {TABS.map((item) => {
              const count =
                item.id === "upcoming" ? upcomingCount : resultsCount;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id)}
                  className={`border-b-2 pb-1 transition-colors ${
                    tab === item.id
                      ? "border-[var(--color-brand)] text-[var(--color-text)]"
                      : "border-transparent text-[var(--color-text-dim)] hover:text-[var(--color-text)]"
                  }`}
                >
                  {item.label}{" "}
                  <span className="tabular text-[11px] font-medium text-[var(--color-text-dim)]">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[var(--color-text-dim)]"
            >
              ⌕
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search teams…"
              aria-label="Search teams"
              className="w-full rounded-md border border-[var(--color-rule)] bg-[var(--color-surface)] py-1.5 pl-8 pr-3 text-sm outline-none placeholder:text-[var(--color-text-dim)] focus:border-[var(--color-brand)] focus:ring-2 focus:ring-[var(--color-brand)]/15 sm:w-56"
            />
          </div>
        </div>

        <div className="mt-2">
          <DateStrip
            dates={dates}
            selected={selected}
            onSelect={jumpTo}
            today={today}
          />
        </div>
      </div>

      {loading && <SkeletonList />}

      {!loading && error && (
        <div className="mt-8 rounded-lg border border-rose-300 bg-rose-50 p-6 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          <p className="font-semibold">Could not load fixtures.</p>
          <p className="mt-1">{error} — is the backend running on port 8000?</p>
          <button
            type="button"
            onClick={() => setReload((value) => value + 1)}
            className="mt-3 rounded-md border border-rose-300 bg-[var(--color-surface)] px-3 py-1.5 text-xs font-semibold text-rose-800 dark:border-rose-800 dark:text-rose-200 hover:border-rose-500"
          >
            Retry
          </button>
        </div>
      )}

      {!loading && !error && groups.length === 0 && (
        <div className="mt-8 rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)] p-8 text-sm text-[var(--color-text-dim)]">
          {normalizedQuery
            ? `No ${tab === "results" ? "results" : "fixtures"} match “${query.trim()}”.`
            : tab === "results"
              ? "No finished matches for this season yet."
              : "No upcoming fixtures for this season yet."}
        </div>
      )}

      {!loading && !error && groups.length > 0 && (
        <div className="lazy-list">
          {groups.map((group) => (
            <section
              key={group.date}
              id={`day-${group.date}`}
              className="scroll-mt-44"
            >
              <div className="flex items-baseline justify-between gap-4 pb-2 pt-8">
                <h2 className="font-display text-2xl font-semibold tracking-tight">
                  {dayLabel(group.date, today)}
                </h2>
                <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-dim)]">
                  {group.matches.length}{" "}
                  {group.matches.length === 1 ? "match" : "matches"}
                </span>
              </div>
              <div className="overflow-hidden rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)]">
                <div className="divide-y divide-[var(--color-rule)]">
                  {group.matches.map((match) => (
                    <MatchRow key={match.id} match={match} />
                  ))}
                </div>
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
