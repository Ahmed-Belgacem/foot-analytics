interface Props {
  results: string[];
}

const COLORS: Record<string, string> = {
  W: "bg-emerald-500",
  D: "bg-gray-400",
  L: "bg-rose-500",
};

export default function FormStreak({ results }: Props) {
  return (
    <div className="flex items-center gap-1">
      {results.map((r, i) => (
        <span
          key={i}
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-white ${COLORS[r] ?? "bg-gray-400"}`}
          title={r}
        >
          {r}
        </span>
      ))}
    </div>
  );
}