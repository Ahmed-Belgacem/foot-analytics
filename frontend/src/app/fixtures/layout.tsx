import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Fixtures & results",
  description:
    "Every Premier League fixture and result, grouped by day, with the model's 1X2 pick and probabilities.",
};

export default function FixturesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
