import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Model performance",
  description:
    "The graded record of stored pre-match 1X2 predictions: accuracy, Brier score, log-loss and confidence tiers.",
};

export default function PerformanceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
