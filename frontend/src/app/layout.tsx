import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";
import { Inter, Newsreader } from "next/font/google";
import SiteNav from "@/components/SiteNav";
import ThemeToggle from "@/components/ThemeToggle";
import "./globals.css";

const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("foot-theme");if(t!=="dark"&&t!=="light"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}var r=document.documentElement;r.dataset.theme=t;r.style.colorScheme=t;}catch(e){}})();`;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Foot Analytics — Premier League model predictions",
    template: "%s · Foot Analytics",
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
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${inter.variable} ${newsreader.variable}`}
    >
      <body className="flex min-h-screen flex-col">
        <Script id="theme-init" strategy="beforeInteractive">
          {THEME_SCRIPT}
        </Script>
        <div className="h-[3px] w-full bg-[var(--color-pl-purple)]" />
        <header className="sticky top-0 z-40 border-b border-[var(--color-rule)] bg-[var(--color-surface)]/95 backdrop-blur">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
            <Link
              href="/"
              aria-label="Foot Analytics home"
              className="flex shrink-0 items-baseline gap-1.5"
            >
              <span className="font-display text-[26px] font-semibold leading-none tracking-tight">
                Foot
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--color-brand)]">
                Analytics
              </span>
            </Link>
            <div className="flex min-w-0 items-center gap-1 sm:gap-2">
              <SiteNav />
              <ThemeToggle />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:py-10">
          {children}
        </main>

        <footer className="mt-16 border-t border-[var(--color-rule)] bg-[var(--color-surface)]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-3">
            <div>
              <div className="font-display text-xl font-semibold">
                Foot Analytics
              </div>
              <p className="mt-2 max-w-xs text-sm leading-6 text-[var(--color-text-dim)]">
                An independent, public model of the Premier League. Every
                probability comes from a Poisson goals model fitted only on
                results available before kickoff.
              </p>
            </div>
            <div>
              <div className="eyebrow">Sections</div>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link href="/fixtures" className="hover:text-[var(--color-brand)]">
                    Fixtures &amp; results
                  </Link>
                </li>
                <li>
                  <Link href="/standings" className="hover:text-[var(--color-brand)]">
                    Standings
                  </Link>
                </li>
                <li>
                  <Link href="/performance" className="hover:text-[var(--color-brand)]">
                    Model performance
                  </Link>
                </li>
                <li>
                  <Link href="/goals" className="hover:text-[var(--color-brand)]">
                    Goals &amp; xG
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <div className="eyebrow">Responsible use</div>
              <p className="mt-3 text-sm leading-6 text-[var(--color-text-dim)]">
                This site is informational only and is not betting advice.
                Probabilities are estimates, not guarantees. If you gamble,
                only stake what you can afford to lose.
              </p>
              <p className="mt-3 text-xs text-[var(--color-text-dim)]">
                © {new Date().getFullYear()} Foot Analytics
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
