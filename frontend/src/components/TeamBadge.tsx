const COLORS = [
  "#0b7a3d",
  "#1d4ed8",
  "#b45309",
  "#7c3aed",
  "#be123c",
  "#0e7490",
  "#4d7c0f",
  "#9a3412",
  "#4338ca",
  "#a21caf",
  "#15803d",
  "#b91c1c",
  "#0369a1",
  "#854d0e",
];

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) {
    h = (h * 31 + value.charCodeAt(i)) >>> 0;
  }
  return h;
}

export function teamInitials(name: string): string {
  const words = name
    .replace(/[^A-Za-z\s]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

const SIZES = {
  sm: "h-6 w-6 text-[9px]",
  md: "h-8 w-8 text-[11px]",
  lg: "h-12 w-12 text-sm",
} as const;

export default function TeamBadge({
  name,
  size = "md",
}: {
  name: string;
  size?: keyof typeof SIZES;
}) {
  const color = COLORS[hash(name) % COLORS.length];
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold tracking-wide text-white ring-1 ring-black/5 ${SIZES[size]}`}
      style={{ backgroundColor: color }}
    >
      {teamInitials(name)}
    </span>
  );
}
