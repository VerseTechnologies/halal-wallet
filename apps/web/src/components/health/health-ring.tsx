'use client';

interface Props {
  value: number; // 0..100
  size?: number;
  thickness?: number;
  label?: string;
  showValue?: boolean;
}

/** Pure-SVG ring (no Recharts) so RTL never breaks it. */
export function HealthRing({
  value,
  size = 192,
  thickness = 14,
  label,
  showValue = true,
}: Props) {
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const safe = Math.max(0, Math.min(100, value));
  const dash = (safe / 100) * c;

  const colour =
    safe >= 70
      ? 'var(--color-primary)'
      : safe >= 40
        ? 'var(--color-doubtful)'
        : 'var(--color-haram)';

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(15,23,42,0.08)"
          strokeWidth={thickness}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colour}
          strokeWidth={thickness}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: 'stroke-dasharray 700ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {showValue ? (
          <span className="text-5xl font-semibold tracking-tight text-slate-900">
            {Math.round(safe)}
          </span>
        ) : null}
        {label ? (
          <span className="mt-1 text-xs uppercase tracking-wider text-slate-500">{label}</span>
        ) : null}
      </div>
    </div>
  );
}
