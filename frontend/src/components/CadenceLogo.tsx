interface CadenceLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export function CadenceLogo({ size = 32, showWordmark = true, className = '' }: CadenceLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="11" fill="#15803D" />
        <circle cx="18" cy="18" r="10.5" stroke="#DCFCE7" strokeOpacity="0.45" strokeWidth="2.2" />
        <path
          d="M18 7.5A10.5 10.5 0 0 1 28.5 18"
          stroke="#FDE047"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <circle cx="18" cy="18" r="3.5" fill="#FEF08A" />
      </svg>
      {showWordmark && (
        <span className="font-semibold tracking-tight text-[#14261C] text-[1.08rem]">
          Cadence
        </span>
      )}
    </div>
  );
}
