"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Fixture, FixturePrediction } from "@/lib/types";
import TeamBadge from "./TeamBadge";

type Outcome = "H" | "D" | "A";

const OUTCOME_LABEL: Record<Outcome, string> = {
  H: "Home win",
  D: "Draw",
  A: "Away win",
};

const ROTATE_MS = 7000;

function pct(value?: number | null): string {
  return value == null ? "—" : `${(value * 100).toFixed(0)}%`;
}

function fixed(value?: number | null, digits = 2): string {
  return value == null ? "—" : value.toFixed(digits);
}

function pickFromPrediction(prediction: FixturePrediction): {
  pick: Outcome;
  prob: number;
} {
  const home = prediction.home_win ?? 0;
  const draw = prediction.draw ?? 0;
  const away = prediction.away_win ?? 0;
  if (home >= draw && home >= away) return { pick: "H", prob: home };
  if (away >= draw) return { pick: "A", prob: away };
  return { pick: "D", prob: draw };
}

function kickoffLabel(date: string, time?: string | null): string {
  const d = new Date(`${date}T12:00:00Z`);
  const label = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
  return time ? `${label} · ${time.slice(0, 5)}` : label;
}

function ProbabilityBar({
  home,
  draw,
  away,
}: {
  home: number;
  draw: number;
  away: number;
}) {
  return (
    <div
      role="img"
      aria-label={`Home win ${pct(home)}, draw ${pct(draw)}, away win ${pct(away)}`}
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-white/10"
    >
      <span style={{ width: `${home * 100}%` }} className="bg-[var(--color-brand)]" />
      <span style={{ width: `${draw * 100}%` }} className="bg-[var(--color-draw)]" />
      <span style={{ width: `${away * 100}%` }} className="bg-[var(--color-away)]" />
    </div>
  );
}

function TeamColumn({
  name,
  align,
}: {
  name: string;
  align: "left" | "right";
}) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center gap-2.5 text-center ${
        align === "right" ? "" : ""
      }`}
    >
      <TeamBadge name={name} size="xl" />
      <span className="max-w-[9rem] text-sm font-medium leading-tight text-white">
        {name}
      </span>
    </div>
  );
}

export default function HeroPager({ fixtures }: { fixtures: Fixture[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (paused || reduced || fixtures.length < 2) return;
    const id = window.setInterval(
      () => setIndex((value) => (value + 1) % fixtures.length),
      ROTATE_MS
    );
    return () => window.clearInterval(id);
  }, [paused, reduced, fixtures.length, index]);

  const count = fixtures.length;

  if (count === 0) {
    return (
      <div className="border border-white/10 bg-[#080506]/80 p-6 backdrop-blur-md sm:p-8">
        <p className="text-[10px] uppercase tracking-[0.24em] text-white/55">
          next fixture
        </p>
        <p className="mt-4 text-sm leading-6 text-white/65">
          No stored prediction to feature right now. The model updates after
          the next sync — browse every fixture in the meantime.
        </p>
        <Link
          href="/fixtures"
          className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[var(--color-brand-bright)] hover:text-white"
        >
          browse fixtures <span aria-hidden="true">→</span>
        </Link>
      </div>
    );
  }

  const safeIndex = Math.min(index, count - 1);
  const fixture = fixtures[safeIndex];
  const prediction = fixture.prediction;
  const pick = prediction ? pickFromPrediction(prediction) : null;
  const home = fixture.home_team?.name ?? "Home";
  const away = fixture.away_team?.name ?? "Away";

  const go = (delta: number) =>
    setIndex((value) => (value + delta + count) % count);

  return (
    <div
      className="relative"
      role="group"
      aria-roledescription="carousel"
      aria-label="Featured upcoming fixtures"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
    >
      <div className="overflow-hidden border border-white/10 bg-[#080506]/85 backdrop-blur-md">
        {/* slide progress */}
        <div className="h-px w-full bg-white/10">
          {!reduced && count > 1 ? (
            <div
              key={`${safeIndex}-${paused ? "paused" : "run"}`}
              className="h-px origin-left bg-[var(--color-brand)]"
              style={{
                animation: `pager-progress ${ROTATE_MS}ms linear forwards`,
                animationPlayState: paused ? "paused" : "running",
              }}
            />
          ) : null}
        </div>

        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
          <span className="text-[10px] uppercase tracking-[0.24em] text-white/55">
            next up
          </span>
          <span className="tabular text-[11px] tracking-[0.16em] text-white/50">
            {String(safeIndex + 1).padStart(2, "0")} /{" "}
            {String(count).padStart(2, "0")}
          </span>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-white/55">
            <span>{kickoffLabel(fixture.date, fixture.time)}</span>
            <span>
              {fixture.matchday ? `matchday ${fixture.matchday}` : fixture.season}
            </span>
          </div>

          <div className="mt-5 grid grid-cols-[1fr_auto_1fr] items-start gap-2">
            <TeamColumn name={home} align="left" />
            <span className="mt-5 font-display text-xs uppercase tracking-[0.2em] text-white/45">
              v
            </span>
            <TeamColumn name={away} align="right" />
          </div>

          {prediction ? (
            <>
              <div className="mt-5">
                <ProbabilityBar
                  home={prediction.home_win}
                  draw={prediction.draw}
                  away={prediction.away_win}
                />
                <div className="mt-2 grid grid-cols-3 text-center text-[10px] uppercase tracking-[0.14em] text-white/55">
                  <span>home {pct(prediction.home_win)}</span>
                  <span>draw {pct(prediction.draw)}</span>
                  <span>away {pct(prediction.away_win)}</span>
                </div>
              </div>

              <div className="mt-5 border-t border-white/10 pt-4">
                <div className="text-[11px] uppercase tracking-[0.2em] text-[#A0A0A0]">
                  MODEL PICK
                </div>
                <div className="mt-3 text-[21px] font-semibold leading-tight text-white">
                  {OUTCOME_LABEL[pick!.pick]}{" "}
                  <span className="tabular text-[var(--color-brand-bright)]">
                    {pct(pick!.prob)}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[#A0A0A0]">
                      xG
                    </div>
                    <div className="mt-1 tabular text-[15px] text-white">
                      {fixed(prediction.expected_home_goals)} –{" "}
                      {fixed(prediction.expected_away_goals)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.14em] text-[#A0A0A0]">
                      Over 2.5 goals
                    </div>
                    <div className="mt-1 tabular text-[15px] text-white">
                      {pct(prediction.over_2_5)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 border-t border-white/10 pt-3">
                  <Link
                    href={`/matches/${fixture.id}`}
                    className="inline-flex items-center gap-2 text-[13px] font-medium text-white/80 transition-colors hover:text-[var(--color-brand-bright)]"
                  >
                    full match analysis <span aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </>
          ) : (
            <div className="mt-5 border-t border-white/10 pt-4 text-sm text-white/55">
              No stored prediction for this fixture yet.
            </div>
          )}
        </div>

        {count > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-1">
              {fixtures.map((item, itemIndex) => {
                const active = itemIndex === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setIndex(itemIndex)}
                    aria-label={`Show ${item.home_team?.name ?? "home"} v ${
                      item.away_team?.name ?? "away"
                    }`}
                    aria-pressed={active}
                    className={`flex h-8 items-center gap-2 px-2 text-[10px] tabular tracking-[0.14em] transition-colors ${
                      active
                        ? "text-white"
                        : "text-white/45 hover:text-white/70"
                    }`}
                  >
                    {String(itemIndex + 1).padStart(2, "0")}
                    <span
                      className={`h-px transition-all ${
                        active
                          ? "w-7 bg-[var(--color-brand)]"
                          : "w-3 bg-white/20"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous featured fixture"
                className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/60 transition-colors hover:border-white/30 hover:text-white"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next featured fixture"
                className="flex h-8 w-8 items-center justify-center border border-white/10 text-white/60 transition-colors hover:border-white/30 hover:text-white"
              >
                →
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <p aria-live={paused ? "polite" : "off"} className="sr-only">
        {`Fixture ${safeIndex + 1} of ${count}: ${home} versus ${away}.`}
      </p>
    </div>
  );
}
