interface Props {
  confidence: number;
  size?: number;
}

function toneColor(c: number): string {
  if (c >= 70) return "var(--color-positive)"; // high confidence
  if (c >= 45) return "var(--color-warning)"; // medium
  return "var(--color-negative)"; // low
}

export default function ConfidenceGauge({ confidence, size = 88 }: Props) {
  const color = toneColor(confidence);
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const filled = (confidence / 100) * circ;

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--color-rule)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={`${filled} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.6s ease" }}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-xl font-bold" style={{ color }}>
          {confidence}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-[var(--color-text-dim)]">
          conf
        </div>
      </div>
    </div>
  );
}