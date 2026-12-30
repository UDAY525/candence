interface CadenceLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

/** People + Timer logo mark matching public/favicon.svg */
export function CadenceLogo({ size = 32, showWordmark = true, className = '' }: CadenceLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0 drop-shadow-[0_2px_8px_rgba(22,163,74,0.28)]"
      >
        <rect width="64" height="64" rx="18" fill="#15803D" />
        <rect x="26" y="7" width="12" height="4.5" rx="2.25" fill="#FDE047" />
        <circle cx="32" cy="34" r="20" stroke="#DCFCE7" strokeOpacity="0.38" strokeWidth="4" />
        <path
          d="M32 14A20 20 0 0 1 51.2 28.4"
          stroke="#FDE047"
          strokeWidth="4.5"
          strokeLinecap="round"
        />
        <circle cx="39.5" cy="29.5" r="4.3" fill="#FEF08A" />
        <path
          d="M33.2 43.2c0-4.1 2.9-7.1 6.3-7.1 3.4 0 6.3 3 6.3 7.1"
          fill="#FEF08A"
          fillOpacity="0.95"
        />
        <circle cx="26.5" cy="28" r="5" fill="#FFFFFF" />
        <path d="M18.4 44.2c0-4.8 3.6-8.4 8.1-8.4 4.5 0 8.1 3.6 8.1 8.4" fill="#FFFFFF" />
      </svg>
      {showWordmark && (
        <span
          className="font-bold tracking-tight text-[var(--c-ink)] text-[1.08rem]"
          style={{ fontFamily: 'var(--font-heading)' }}
        >
          Cadence
        </span>
      )}
    </div>
  );
}
