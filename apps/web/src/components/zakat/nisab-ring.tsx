'use client';

import { useTranslation } from 'react-i18next';

interface Props {
  haulDays: number;
  elapsed: number;
  size?: number;
  thickness?: number;
}

/**
 * Lunar-year (354 days) progress ring. Calm, gold accent.
 *
 * Renders as an SVG that fills its parent (via 100% width/height and a
 * viewBox), so callers can wrap it in a responsive `aspect-square` container.
 * A pixel `size` prop still works for fixed-size legacy usage.
 */
export function NisabRing({ haulDays, elapsed, size, thickness = 14 }: Props) {
  const { t } = useTranslation();
  // We use a fixed internal coordinate space and scale via viewBox.
  const VB = size ?? 220;
  const r = (VB - thickness) / 2;
  const c = 2 * Math.PI * r;
  const safe = Math.max(0, Math.min(haulDays, elapsed));
  const ratio = haulDays > 0 ? safe / haulDays : 0;
  const dash = ratio * c;
  const left = Math.max(0, haulDays - safe);

  const wrapperStyle = size
    ? { width: size, height: size }
    : { width: '100%', height: '100%' };

  return (
    <div className="relative inline-grid place-items-center" style={wrapperStyle}>
      <svg
        viewBox={`0 0 ${VB} ${VB}`}
        className="-rotate-90 h-full w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="zakat-grad" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0%" stopColor="#D4A017" />
            <stop offset="100%" stopColor="#A8810F" />
          </linearGradient>
        </defs>
        <circle
          cx={VB / 2}
          cy={VB / 2}
          r={r}
          stroke="rgba(212,160,23,0.15)"
          strokeWidth={thickness}
          fill="none"
        />
        <circle
          cx={VB / 2}
          cy={VB / 2}
          r={r}
          stroke="url(#zakat-grad)"
          strokeWidth={thickness}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          style={{ transition: 'stroke-dasharray 800ms cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className="text-3xl font-semibold tracking-tight text-slate-900">{left}</div>
        <div className="mt-1 text-xs uppercase tracking-wider text-slate-500">
          {t('zakat.haulCountdown', { days: left })}
        </div>
      </div>
    </div>
  );
}
