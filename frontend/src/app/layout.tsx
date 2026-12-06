import type { Metadata } from "next";
import Link from "next/link";
import { Outfit } from "next/font/google";
import SiteNav from "@/components/SiteNav";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "FootAnalytics — Premier League model predictions",
    template: "%s · FootAnalytics",
  },
  description:
    "An independent Poisson model of the Premier League: 1X2 and over/under probabilities, value against the bookmakers, and a public record graded after every match.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={outfit.variable}
    >
      <body className="flex min-h-screen flex-col">
        <a
          href="#main"
          className="sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:rounded focus:bg-[var(--color-brand)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
        >
          Skip to content
        </a>

        <div
          aria-hidden="true"
          className="h-px w-full bg-gradient-to-r from-transparent via-[var(--color-brand)] to-transparent"
        />

        <header className="sticky top-0 z-40 border-b border-[var(--color-rule)] bg-[#050304]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-6 px-4 py-3 sm:px-6 lg:h-16 lg:flex-nowrap lg:py-0">
            <Link
              href="/"
              aria-label="FootAnalytics home"
              className="group shrink-0"
            >
              <span className="font-display text-[21px] font-semibold leading-none tracking-[-0.045em] text-[var(--color-text)]">
                Foot<span className="text-[var(--color-brand-bright)] transition-colors group-hover:text-white">Analytics</span>
              </span>
            </Link>

            <div className="w-full min-w-0 sm:ml-auto sm:w-auto">
              <SiteNav />
            </div>
          </div>
        </header>

        <main
          id="main"
          className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 sm:py-10"
        >
          {children}
        </main>

        <footer className="mt-20 border-t border-[var(--color-rule)] bg-[var(--color-surface)]/60">
          <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_0.7fr_1fr]">
            <div>
              <div className="font-display text-xl font-semibold tracking-[-0.04em]">
                Foot<span className="text-[var(--color-brand-bright)]">Analytics</span>
              </div>
              <p className="mt-3 max-w-sm text-sm leading-6 text-[var(--color-text-dim)]">
                An independent, public model of the Premier League. Every
                probability comes from a Poisson goals model fitted only on
                results available before kickoff.
              </p>
            </div>

            <div>
              <div className="eyebrow">Sections</div>
              <ul className="mt-4 space-y-2.5 text-sm lowercase">
                <li>
                  <Link
                    href="/fixtures"
                    className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand-bright)]"
                  >
                    fixtures &amp; results
                  </Link>
                </li>
                <li>
                  <Link
                    href="/standings"
                    className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand-bright)]"
                  >
                    standings
                  </Link>
                </li>
                <li>
                  <Link
                    href="/performance"
                    className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand-bright)]"
                  >
                    model performance
                  </Link>
                </li>
                <li>
                  <Link
                    href="/goals"
                    className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand-bright)]"
                  >
                    goals &amp; xg
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <div className="eyebrow">Responsible use</div>
              <p className="mt-4 text-sm leading-6 text-[var(--color-text-dim)]">
                This site is informational only and is not betting advice.
                Probabilities are estimates, not guarantees. If you gamble,
                only stake what you can afford to lose.
              </p>
              <p className="mt-4 text-xs leading-5 text-[var(--color-text-dim)]/70">
                Club crests are the trademarks of their respective owners and
                are used here for identification only.
              </p>
              <p className="mt-3 text-xs text-[var(--color-text-dim)]/70">
                © {new Date().getFullYear()} FootAnalytics
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
