import { cn } from '@/lib/utils';

export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', className)}
      aria-hidden
    >
      <defs>
        <linearGradient id="zbg" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0F766E" />
          <stop offset="1" stopColor="#115E59" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#zbg)" />
      <path
        d="M22 9H10v3l8 0L9.6 22.2c-.5.7-.06 1.8.8 1.8H22v-3h-8l8.4-10.2c.55-.66.1-1.8-.8-1.8Z"
        fill="#D4A017"
      />
      <circle cx="24" cy="8.5" r="1.5" fill="#D4A017" />
    </svg>
  );
}

export function BrandLogo({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
      <BrandMark size={28} />
      <span className="text-[1.05rem] text-slate-900">Halal Wallet</span>
    </span>
  );
}
