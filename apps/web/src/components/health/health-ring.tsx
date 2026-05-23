'use client';

interface Props {
  value: number; // 0..100
  size?: number;
  thickness?: number;
  label?: string;
  showValue?: boolean;
}

/**
 * Pure-SVG ring (no Recharts) so RTL never breaks it.
 *
 * Renders into a parent-sized container by default — the SVG fills 100%
 * via viewBox. Pass `size` to opt-in to a fixed pixel size.
 */
export function HealthRing({
  value,
  size,
  thickness = 14,
  label,
  showValue = true,
}: Props) {
  // Use a fixed internal coordinate space and scale via viewBox so the
  // ring can shrink to any parent dimension on mobile.
  const VB = size ?? 192;
  const r = (VB - thickness) / 2;
  const c = 2 * Math.PI * r;
  const safe = Math.max(0, Math.min(100, value));
  const dash = (safe / 100) * c;

  const colour =
    safe >= 70
      ? 'var(--color-primary)'
      : safe >= 40
        ? 'var(--color-doubtful)'
        : 'var(--color-haram)';

  const wrapperStyle = size
    ? { width: size, height: size }
    : { width: '100%', height: '100%' };

  return (
    <div
      className="relative inline-grid place-items-center"
      style={wrapperStyle}
    >
      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        className="-rotate-90 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <circle
          cx={VB / 2}
          cy={VB / 2}
          r={r}
          stroke="rgba(15,23,42,0.08)"
          strokeWidth={thickness}
          fill="none"
        />
        <circle
          cx={VB / 2}
          cy={VB / 2}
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
          <span className="text-4xl font-semibold tracking-tight text-slate-900 md:text-5xl">
            {Math.round(safe)}
          </span>
        ) : null}
        {label ? (
          <span className="mt-1 text-[10px] uppercase tracking-wider text-slate-500 md:text-xs">
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}
