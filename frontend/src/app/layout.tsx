import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Foot Analytics",
  description: "EPL match analysis, odds comparison, and model predictions",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
            <a href="/" className="text-lg font-bold tracking-tight">
              <span className="text-[var(--color-brand)]">⚽ Foot</span> Analytics
            </a>
            <nav className="flex items-center gap-4 text-sm">
              <a href="/" className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand)]">
                Matches
              </a>
              <a
                href="/standings"
                className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand)]"
              >
                Standings
              </a>
              <a
                href="/performance"
                className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand)]"
              >
                Model Performance
              </a>
              <a
                href="/goals"
                className="text-[var(--color-text-dim)] transition-colors hover:text-[var(--color-brand)]"
              >
                Goals &amp; xG
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="border-t border-[var(--color-border)] py-6 text-center text-xs text-[var(--color-text-dim)]">
          Foot Analytics — informational tool. Not betting advice. Please gamble responsibly.
        </footer>
      </body>
    </html>
  );
}