import Image from "next/image";
import Link from "next/link";
import {
  fetchFixtures,
  fetchGoalsPerformance,
  fetchModelPerformance,
} from "@/lib/api";
import type {
  Fixture,
  GoalsPerformance,
  ModelPerformance,
} from "@/lib/types";
import HeroPager from "@/components/HeroPager";
import MatchRow from "@/components/MatchRow";

export const metadata = {
  title: "FootAnalytics — Premier League model predictions",
};

function FeaturedStat({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-[var(--color-paper)] px-5 py-7 sm:px-6">
      <div
        className={`tabular font-display text-4xl font-light tracking-[-0.04em] ${
          accent ? "text-[var(--color-brand-bright)]" : "text-[var(--color-text)]"
        }`}
      >
        {value}
      </div>
      <div className="eyebrow mt-3">{label}</div>
      <div className="mt-1.5 text-[11px] text-[var(--color-text-dim)]">
        {hint}
      </div>
    </div>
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
      <h2 className="mt-3 font-display text-3xl font-medium tracking-[-0.035em] sm:text-4xl">
        {title}
      </h2>
      {deck && (
        <p className="mt-4 max-w-2xl text-sm leading-7 text-[var(--color-text-dim)]">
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

  const featured = upcoming.filter((match) => match.prediction).slice(0, 3);

  const seasonLabel = (performance?.season ?? goals?.season ?? "2026-27").replace(
    "-",
    "–"
  );
  const gradedCount = performance?.resolved ?? goals?.total ?? null;

  const CONFIDENCE_MIN = 6;
  const confidentRows =
    performance?.rows?.filter((r) => (r.confidence ?? 0) >= CONFIDENCE_MIN) ?? [];
  const confidentCorrect = confidentRows.filter((r) => r.correct).length;
  const confidentAccuracy =
    confidentRows.length > 0 ? confidentCorrect / confidentRows.length : null;

  const stats = [
    {
      label: "1X2 accuracy",
      value:
        confidentAccuracy != null
          ? `${(confidentAccuracy * 100).toFixed(1)}%`
          : performance?.accuracy != null
            ? `${(performance.accuracy * 100).toFixed(1)}%`
            : "—",
      hint:
        confidentRows.length > 0
          ? `${confidentRows.length} picks this season · confidence ≥ ${CONFIDENCE_MIN}%`
          : performance?.resolved != null
            ? `${performance.resolved} matches graded this season`
            : "No data yet",
      accent: true,
    },
    {
      label: "Over / under",
      value:
        goals?.over_under.accuracy != null
          ? `${(goals.over_under.accuracy * 100).toFixed(1)}%`
          : "—",
      hint:
        goals?.total != null
          ? `${goals.total} matches graded this season`
          : "No data yet",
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
        <div className="mb-6 border border-[var(--color-brand)]/40 bg-[var(--color-brand)]/10 px-4 py-3 text-sm text-[#ff8b9b]">
          Live model data could not be loaded. Check that the backend is running
          on port 8000 and refresh.
        </div>
      )}

      {/* Full-viewport cinematic hero */}
      <section
        className={`relative left-1/2 w-screen -translate-x-1/2 overflow-hidden border-b border-[var(--color-rule)] bg-[#050304] text-white ${
          loadError ? "" : "-mt-8 sm:-mt-10"
        }`}
      >
        <div aria-hidden="true" className="absolute inset-0">
          <Image
            src="/stadium.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="animate-hero-zoom object-cover object-center grayscale"
          />
          <div className="absolute inset-0 bg-[#a5102a] opacity-45 mix-blend-multiply" />
          <div className="absolute inset-0 bg-[linear-gradient(100deg,#050304_0%,rgba(5,3,4,0.86)_28%,rgba(5,3,4,0.62)_48%,rgba(5,3,4,0.18)_72%,rgba(5,3,4,0.03)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050304] via-[#050304]/45 to-transparent" />
        </div>

        <div className="relative mx-auto grid max-w-[1320px] items-center gap-12 px-5 py-14 sm:px-8 lg:min-h-[calc(100svh-4rem)] lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:px-12 lg:py-20">
          <div className="animate-rise max-w-2xl">
            <h1 className="font-display text-[clamp(2.8rem,6vw,5.25rem)] font-light leading-[0.92] tracking-[-0.05em] text-white">
              Premier League,
              <br />
              <span className="text-[var(--color-brand-bright)]">modelled</span>{" "}
              match by match.
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-7 text-white/65 sm:text-base sm:leading-8">
              A Poisson goals model turns three decades of results into 1X2 and
              over/under probabilities. Every pick is stored before kickoff,
              then graded in public when the whistle goes.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/fixtures"
                className="group inline-flex items-center gap-2 bg-[var(--color-brand)] px-5 py-3 text-[13px] font-medium lowercase tracking-[0.02em] text-white transition-colors hover:bg-[#ff2d47]"
              >
                browse fixtures
                <span
                  aria-hidden="true"
                  className="transition-transform group-hover:translate-x-0.5"
                >
                  →
                </span>
              </Link>
              <Link
                href="/performance"
                className="inline-flex items-center gap-2 border border-white/20 px-5 py-3 text-[13px] font-medium lowercase tracking-[0.02em] text-white/80 transition-colors hover:border-white/50 hover:text-white"
              >
                see the record
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/55">
              <span>independent</span>
              <span className="text-[var(--color-brand-bright)]">/</span>
              <span>updated after every matchday</span>
              <span className="text-[var(--color-brand-bright)]">/</span>
              <span>not betting advice</span>
            </div>
          </div>

          <div className="animate-rise w-full max-w-xl justify-self-end [animation-delay:120ms]">
            <HeroPager fixtures={featured} />
          </div>
        </div>
      </section>

      <section aria-label="Model record" className="py-12 sm:py-14">
        <p className="eyebrow mb-4">{seasonLabel} season accuracy</p>
        <div className="grid grid-cols-1 gap-px border border-[var(--color-rule)] bg-[var(--color-rule)] sm:grid-cols-3">
          {stats.map((stat) => (
            <FeaturedStat key={stat.label} {...stat} />
          ))}
        </div>
      </section>

      {/* Method */}
      <section className="border-t border-[var(--color-rule)] py-14 sm:py-16">
        <SectionHeading
          eyebrow="Method"
          title="How the model works"
          deck="A deliberately simple, auditable model. The goal is not a black box — it is a repeatable process you can inspect."
        />
        <div className="mt-10 grid gap-8 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div
              key={step.title}
              className="border-t border-[var(--color-rule)] pt-5"
            >
              <div className="tabular font-display text-2xl font-light text-[var(--color-brand-bright)]">
                0{index + 1}
              </div>
              <h3 className="mt-3 text-base font-medium tracking-[-0.01em]">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-[var(--color-text-dim)]">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* This week */}
      <section className="border-t border-[var(--color-rule)] py-14 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Fixtures" title="This week's model calls" />
          <Link
            href="/fixtures"
            className="group inline-flex items-center gap-2 text-sm font-medium text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand-bright)]"
          >
            all fixtures
            <span
              aria-hidden="true"
              className="transition-transform group-hover:translate-x-0.5"
            >
              →
            </span>
          </Link>
        </div>

        {upcoming.length > 0 ? (
          <div className="mt-8 overflow-hidden border border-[var(--color-rule)] bg-[var(--color-surface)]">
            <div className="divide-y divide-[var(--color-rule)]">
              {upcoming.slice(0, 6).map((match) => (
                <MatchRow key={match.id} match={match} />
              ))}
            </div>
          </div>
        ) : (
          <div className="mt-8 border border-[var(--color-rule)] bg-[var(--color-surface)] p-6 text-sm text-[var(--color-text-dim)]">
            No upcoming fixtures are loaded. The scheduler will populate them
            on its next run.
          </div>
        )}
      </section>

      {/* Explore */}
      <section className="border-t border-[var(--color-rule)] py-14 sm:py-16">
        <SectionHeading eyebrow="Explore" title="Inside the analysis" />
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {EXPLORE.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group border border-[var(--color-rule)] bg-[var(--color-surface)] p-5 transition-colors hover:border-[var(--color-brand)]/60 hover:bg-[var(--color-surface-light)] sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-medium tracking-[-0.02em]">
                  {item.title}
                </h3>
                <span
                  aria-hidden="true"
                  className="text-[var(--color-text-dim)] transition-all group-hover:translate-x-0.5 group-hover:text-[var(--color-brand-bright)]"
                >
                  →
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-6 text-[var(--color-text-dim)]">
                {item.body}
              </p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
