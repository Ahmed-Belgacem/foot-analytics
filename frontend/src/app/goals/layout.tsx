import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Goals & xG",
  description:
    "Over/under 2.5 accuracy and expected-goals calibration, graded against every finished match.",
};

export default function GoalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
