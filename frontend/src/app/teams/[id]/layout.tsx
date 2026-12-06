import type { Metadata } from "next";
import { fetchTeam } from "@/lib/api";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const team = await fetchTeam(id);
    return {
      title: team.team.name,
      description: `${team.team.name}: ${team.season} form, results and upcoming fixtures.`,
    };
  } catch {
    return { title: "Team profile" };
  }
}

export default function TeamLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
