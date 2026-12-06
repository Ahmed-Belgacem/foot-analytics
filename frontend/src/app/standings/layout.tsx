import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Standings",
  description:
    "The Premier League table computed from finished results, with form and goal difference.",
};

export default function StandingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
