import { useId } from 'react';

interface LogoProps {
  compact?: boolean;
}

export function Logo({ compact = false }: LogoProps) {
  const id = useId().replace(/:/g, '');

  return (
    <span className="logo">
      <svg
        className="logo-mark"
        viewBox="0 0 64 64"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={`${id}-clip`}>
            <rect width="64" height="64" rx="17" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-clip)`}>
          <rect width="64" height="64" fill="#171b13" />
          <path
            d="M15 45.5V35.8M26.7 45.5V28.5M38.3 45.5V36.4M50 45.5V20"
            stroke="#d8ff55"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M33.5 28.5L41 21L48 27.2"
            stroke="#f4f1e8"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="49.5" cy="20" r="2.7" fill="#f4f1e8" />
        </g>
      </svg>
      {!compact && (
        <span className="logo-word">
          recoup<span className="logo-dot">.</span>
        </span>
      )}
    </span>
  );
}
