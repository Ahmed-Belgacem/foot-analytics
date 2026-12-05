import Image from "next/image";
import Link from "next/link";
import {
  fetchFixtures,
  fetchGoalsPerformance,
  fetchModelPerformance,
} from "@/lib/api";
import type {
  Fixture,
  FixturePrediction,
  GoalsPerformance,
  ModelPerformance,
} from "@/lib/types";
import MatchRow from "@/components/MatchRow";
import ProbabilityBar from "@/components/ProbabilityBar";
import TeamBadge from "@/components/TeamBadge";

export const metadata = {
  title: "Foot Analytics — Premier League model predictions",
};

type Outcome = "H" | "D" | "A";

const OUTCOME_LABEL: Record<Outcome, string> = {
  H: "Home win",
  D: "Draw",
  A: "Away win",
};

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

function shortDate(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function FeaturedFixture({ fixture }: { fixture: Fixture | null }) {
  if (!fixture) {
    return (
      <div className="card flex min-h-[22rem] flex-col items-center justify-center p-8 text-center">
        <span className="eyebrow">Next fixture</span>
        <p className="mt-3 text-sm text-[var(--color-text-dim)]">
          No upcoming fixtures are loaded right now. Check that the backend is
          running and the schedule has been synced.
        </p>
      </div>
    );
  }

  const prediction = fixture.prediction;
  const pick = prediction ? pickFromPrediction(prediction) : null;

  return (
    <div className="card overflow-hidden shadow-[0_1px_0_rgba(17,24,39,0.04)]">
      <div className="flex items-center justify-between border-b border-[var(--color-rule)] bg-[var(--color-surface-light)] px-5 py-3">
        <span className="eyebrow">Next fixture</span>
        <span className="text-[11px] font-medium text-[var(--color-text-dim)]">
          {shortDate(fixture.date)}
          {fixture.time ? ` · ${fixture.time.slice(0, 5)}` : ""}
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamBadge name={fixture.home_team?.name ?? "?"} size="lg" />
            <span className="text-sm font-semibold leading-tight">
              {fixture.home_team?.name ?? "?"}
            </span>
          </div>
          <span className="font-display text-2xl text-[var(--color-text-dim)]">
            v
          </span>
          <div className="flex flex-col items-center gap-2 text-center">
            <TeamBadge name={fixture.away_team?.name ?? "?"} size="lg" />
            <span className="text-sm font-semibold leading-tight">
              {fixture.away_team?.name ?? "?"}
            </span>
          </div>
        </div>

        {prediction ? (
          <>
            <div className="mt-5">
              <ProbabilityBar
                home={prediction.home_win}
                draw={prediction.draw}
                away={prediction.away_win}
              />
            </div>
            <div className="mt-2 grid grid-cols-3 text-center text-[11px] text-[var(--color-text-dim)]">
              <span>Home {pct(prediction.home_win)}</span>
              <span>Draw {pct(prediction.draw)}</span>
              <span>Away {pct(prediction.away_win)}</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--color-rule)] pt-4 text-center">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-dim)]">
                  Model xG
                </div>
                <div className="tabular mt-0.5 text-sm font-semibold">
                  {fixed(prediction.expected_home_goals)} –{" "}
                  {fixed(prediction.expected_away_goals)}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-dim)]">
                  Over 2.5
                </div>
                <div className="tabular mt-0.5 text-sm font-semibold">
                  {pct(prediction.over_2_5)}
                </div>
              </div>
            </div>

            {pick && (
              <div className="mt-4 flex items-center justify-between rounded-md bg-[var(--color-surface-light)] px-3 py-2 text-xs">
                <span className="text-[var(--color-text-dim)]">Model pick</span>
                <span className="font-semibold">
                  {OUTCOME_LABEL[pick.pick]}{" "}
                  <span className="tabular text-[var(--color-brand)]">
                    {pct(pick.prob)}
                  </span>
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="mt-5 text-center text-sm text-[var(--color-text-dim)]">
            No stored prediction for this fixture yet.
          </p>
        )}

        <Link
          href={`/matches/${fixture.id}`}
          className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-brand)] hover:underline"
        >
          Full match analysis <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}

function StatBand({
  stats,
}: {
  stats: { label: string; value: string; hint: string }[];
}) {
  return (
    <section aria-label="Model record" className="py-10">
      <div className="grid grid-cols-2 divide-y divide-[var(--color-rule)] border-y border-[var(--color-rule)] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        {stats.map((stat) => (
          <div key={stat.label} className="px-4 py-5 text-center sm:py-6">
            <div className="tabular font-display text-3xl font-semibold tracking-tight">
              {stat.value}
            </div>
            <div className="mt-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--color-text-dim)]">
              {stat.label}
            </div>
            <div className="mt-1 text-[11px] text-[var(--color-text-dim)]">
              {stat.hint}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function SectionHeading({
  eyebrow,
  title,
  deck,
}: {
  eyebrow: string;
  title: string;
  deck?: string;
}) {
  return (
    <div>
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
        {title}
      </h2>
      {deck && (
        <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--color-text-dim)]">
          {deck}
        </p>
      )}
    </div>
  );
}

const STEPS = [
  {
    title: "Fit the model",
    body: "For every fixture, a Poisson goals model is fitted on all matches played strictly before kickoff. No future information leaks in.",
  },
  {
    title: "Turn it into probabilities",
    body: "Expected goals become 1X2 and over/under probabilities, with low-sample teams shrunk toward the league average so early-season results do not distort the numbers.",
  },
  {
    title: "Grade the call",
    body: "Each stored prediction is compared with the final score. Accuracy, Brier score and log-loss are published and updated as results land.",
  },
];

const EXPLORE = [
  {
    href: "/fixtures",
    title: "Fixtures & results",
    body: "Every match of the season grouped by day, with the model's pick and probabilities attached.",
  },
  {
    href: "/standings",
    title: "Standings",
    body: "The league table computed from the finished results in the database, with form and goal difference.",
  },
  {
    href: "/performance",
    title: "Model performance",
    body: "The full graded record: accuracy, Brier score, log-loss, and a breakdown by confidence tier.",
  },
  {
    href: "/goals",
    title: "Goals & xG",
    body: "Over/under accuracy and expected-goals calibration — how close the model gets to the actual scoreline.",
  },
];

export default async function LandingPage() {
  let upcoming: Fixture[] = [];
  let performance: ModelPerformance | null = null;
  let goals: GoalsPerformance | null = null;
  let loadError = false;

  try {
    const [fixtures, modelPerformance, goalsPerformance] = await Promise.all([
      fetchFixtures(undefined, "upcoming", 8),
      fetchModelPerformance(500),
      fetchGoalsPerformance(500),
    ]);
    upcoming = fixtures.matches;
    performance = modelPerformance;
    goals = goalsPerformance;
  } catch {
    loadError = true;
  }

  const featured = upcoming.find((match) => match.prediction) ?? null;

  const stats = [
    {
      label: "1X2 accuracy",
      value: performance?.accuracy != null ? `${(performance.accuracy * 100).toFixed(1)}%` : "—",
      hint: performance ? `${performance.resolved} matches graded` : "No data yet",
    },
    {
      label: "Log-loss",
      value: performance?.log_loss != null ? performance.log_loss.toFixed(3) : "—",
      hint: "Lower is better",
    },
    {
      label: "Over / under",
      value:
        goals?.over_under.accuracy != null
          ? `${(goals.over_under.accuracy * 100).toFixed(1)}%`
          : "—",
      hint: goals ? `${goals.total} matches graded` : "No data yet",
    },
    {
      label: "xG error",
      value: goals?.xg.mae_total != null ? goals.xg.mae_total.toFixed(2) : "—",
      hint: "Mean absolute, total goals",
    },
  ];

  return (
    <div>
      {loadError && (
        <div className="mb-6 rounded-md border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200">
          Live model data could not be loaded. Check that the backend is
          running on port 8000 and refresh.
        </div>
      )}

      {/* Hero */}
      <section className="grid items-center gap-10 border-b border-[var(--color-rule)] pb-12 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14 lg:pb-16">
        <div>
          <p className="eyebrow">Model-driven Premier League analysis</p>
          <h1 className="mt-4 font-display text-[2.75rem] font-semibold leading-[1.03] tracking-tight sm:text-6xl">
            Premier League predictions
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-[var(--color-text-dim)] sm:text-lg sm:leading-8">
            A Poisson goals model turns three decades of results into 1X2 and
            over/under probabilities — then every pick is graded in public.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link
              href="/fixtures"
              className="rounded-md bg-[var(--color-btn)] px-5 py-3 text-sm font-semibold text-[var(--color-btn-text)] transition-opacity hover:opacity-90"
            >
              Browse fixtures
            </Link>
            <Link
              href="/performance"
              className="rounded-md border border-[var(--color-rule)] bg-[var(--color-surface)] px-5 py-3 text-sm font-semibold transition-colors hover:border-[var(--color-text)]"
            >
              See the model&apos;s record
            </Link>
          </div>
          <p className="mt-5 text-xs text-[var(--color-text-dim)]">
            Independent · Updated after every matchday · Not betting advice
          </p>
        </div>

        <FeaturedFixture fixture={featured} />
      </section>

      {/* Matchday photo */}
      <figure className="mt-8 overflow-hidden rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)]">
        <div className="relative aspect-[16/9] sm:aspect-[3/1] lg:aspect-[4.72/1]">
          <Image
            src="/emirates-stadium.jpg"
            alt="Interior of a Premier League stadium before kickoff"
            fill
            priority
            sizes="(min-width: 1152px) 1120px, 100vw"
            className="object-cover object-center"
          />
        </div>
        <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-[var(--color-rule)] px-4 py-2.5 text-[11px] text-[var(--color-text-dim)]">
          <span className="font-semibold uppercase tracking-[0.16em]">
            Premier League matchday
          </span>
          <span>
            Emirates Stadium, London · Photo: Ed g2s / Wikimedia Commons,{" "}
            <a
              href="https://creativecommons.org/licenses/by-sa/3.0/"
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[var(--color-rule)] underline-offset-2 hover:text-[var(--color-text)]"
            >
              CC BY-SA 3.0
            </a>
          </span>
        </figcaption>
      </figure>

      <StatBand stats={stats} />

      {/* Method */}
      <section className="border-t border-[var(--color-rule)] py-12 sm:py-14">
        <SectionHeading
          eyebrow="Method"
          title="How the model works"
          deck="A deliberately simple, auditable model. The goal is not a black box — it is a repeatable process you can inspect."
        />
        <div className="mt-8 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className="border-t-2 border-[var(--color-text)] pt-4"
            >
              <div className="font-display text-3xl font-semibold text-[var(--color-brand)]">
                0{index + 1}
              </div>
              <h3 className="mt-2 text-base font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-dim)]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* This week */}
      <section className="border-t border-[var(--color-rule)] py-12 sm:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            eyebrow="Fixtures"
            title="This week's model calls"
          />
          <Link
            href="/fixtures"
            className="text-sm font-semibold text-[var(--color-brand)] hover:underline"
          >
            All fixtures →
          </Link>
        </div>

        {upcoming.length > 0 ? (
          <div className="mt-6 overflow-hidden rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)]">
            <div className="divide-y divide-[var(--color-rule)]">
              {upcoming.slice(0, 6).map((match) => (
                <MatchRow key={match.id} match={match} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-6 rounded-lg border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-dim)]">
            No upcoming fixtures are loaded. The scheduler will populate them
            on its next run.
          </div>
        )}
      </section>

      {/* Explore */}
      <section className="border-t border-[var(--color-rule)] py-12 sm:py-14">
        <SectionHeading
          eyebrow="Explore"
          title="Inside the analysis"
        />
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {EXPLORE.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="card group p-5 transition-colors hover:border-[var(--color-text)]"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-semibold">
                  {item.title}
                </h3>
                <span
                  aria-hidden="true"
                  className="text-[var(--color-text-dim)] transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </div>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-dim)]">
                {item.body}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
