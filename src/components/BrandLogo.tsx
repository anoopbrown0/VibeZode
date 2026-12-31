import { useId } from 'react';

interface BrandLogoProps {
  compact?: boolean;
  showWordmark?: boolean;
  variant?: 'dark' | 'auto';
  className?: string;
}

const DARK_LOGO_SRC = '/assets/aistudio/vibezode-logo-dark.webp';
const LIGHT_LOGO_SRC = '/assets/aistudio/vibezode-logo-light.webp';

export function BrandMark({ className = 'w-8 h-5' }: { className?: string }) {
  const gradientId = useId();
  return (
    <svg
      viewBox="0 0 42 26"
      fill="none"
      aria-hidden="true"
      className={`${className} shrink-0`}
    >
      <defs>
        <linearGradient
          id={gradientId}
          x1="21"
          y1="4.5"
          x2="21"
          y2="21.5"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFF08A" />
          <stop offset="52%" stopColor="#FFC72C" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>
      <path
        d="M11 5.5L3.5 13L11 20.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M31 5.5L38.5 13L31 20.5"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M21 4.2C21.8 9.2 24.4 12.1 29.8 13C24.4 13.9 21.8 16.8 21 21.8C20.2 16.8 17.6 13.9 12.2 13C17.6 12.1 20.2 9.2 21 4.2Z"
        fill={`url(#${gradientId})`}
      />
    </svg>
  );
}

export function BrandLogo({
  compact = false,
  showWordmark = true,
  variant = 'dark',
  className = '',
}: BrandLogoProps) {
  if (!showWordmark) {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <BrandMark className={compact ? 'w-7 h-[18px] text-current' : 'w-8 h-5 text-current'} />
      </span>
    );
  }

  const sizeClass = compact
    ? 'h-[19px] sm:h-[21px]'
    : 'h-[21px] sm:h-[25px]';

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      {variant === 'auto' ? (
        <>
          <img
            src={LIGHT_LOGO_SRC}
            alt="VibeZode"
            width={640}
            height={101}
            decoding="async"
            draggable={false}
            className={`${sizeClass} w-auto block dark:hidden select-none pointer-events-none`}
          />
          <img
            src={DARK_LOGO_SRC}
            alt="VibeZode"
            width={640}
            height={101}
            decoding="async"
            draggable={false}
            className={`${sizeClass} w-auto hidden dark:block select-none pointer-events-none`}
          />
        </>
      ) : (
        <img
          src={DARK_LOGO_SRC}
          alt="VibeZode"
          width={640}
          height={101}
          decoding="async"
          draggable={false}
          className={`${sizeClass} w-auto block select-none pointer-events-none`}
        />
      )}
    </span>
  );
}
