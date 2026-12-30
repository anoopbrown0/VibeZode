import type { RefObject } from 'react';

interface MagneticSparkStatProps {
  label: string;
  value: string;
  title?: string;
  variant?: 'gold' | 'sky' | 'neutral';
  labelClassName?: string;
  floatClass?: string;
  className?: string;
  containerRef?: RefObject<HTMLElement | null>;
  attractStrength?: number;
  compact?: boolean;
}

const PALETTE = {
  gold: {
    border: 'border-[#D4AF37]/30',
    valueClass: 'bg-gradient-to-b from-[#FFFDF5] via-[#F7E3A8] to-[#D4AF37] bg-clip-text text-transparent',
    labelClass: 'text-[#E7CFA0]',
    bgClass: 'bg-gradient-to-br from-[#231F19] via-[#1A1815] to-[#131210]',
  },
  sky: {
    border: 'border-[#38BDF8]/30',
    valueClass: 'bg-gradient-to-b from-white via-[#E0F2FE] to-[#7DD3FC] bg-clip-text text-transparent',
    labelClass: 'text-[#BAE6FD]',
    bgClass: 'bg-gradient-to-br from-[#0F1E3A] to-[#060B17]',
  },
  neutral: {
    border: 'border-white/[0.16]',
    valueClass: 'text-white',
    labelClass: 'text-[#CBD5E1]',
    bgClass: 'bg-gradient-to-br from-[#1B1A19] to-[#11100F]',
  },
};

export function MagneticSparkStat({
  label,
  value,
  title,
  variant = 'sky',
  labelClassName,
  className = '',
  compact = false,
}: MagneticSparkStatProps) {
  const palette = PALETTE[variant];

  return (
    <div className={className}>
      <div
        className={`relative h-full overflow-hidden rounded-2xl ${palette.bgClass} border ${palette.border} ${
          compact
            ? 'px-2.5 md:px-3 lg:px-5 py-2.5 md:py-3.5 lg:py-4.5'
            : 'px-2.5 sm:px-4 lg:px-5 py-3 sm:py-4.5'
        } shadow-[0_14px_34px_-20px_rgba(0,0,0,0.68)]`}
      >
        <div className="relative z-10">
          <p
            className={`${
              compact
                ? 'text-[9px] md:text-[9.5px] lg:text-[11px] tracking-[0.06em] lg:tracking-[0.12em]'
                : 'text-[9.5px] sm:text-[10.5px] lg:text-[11px] tracking-[0.09em] sm:tracking-[0.12em]'
            } font-bold uppercase truncate ${labelClassName ?? palette.labelClass}`}
          >
            {label}
          </p>
          <p
            title={title}
            className={`font-display ${
              compact
                ? 'text-[1.35rem] md:text-[1.65rem] lg:text-[2.75rem]'
                : 'text-[1.45rem] sm:text-[2.25rem] lg:text-[2.75rem]'
            } font-black leading-none tracking-[-0.04em] tabular-nums whitespace-nowrap mt-1.5 ${palette.valueClass}`}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
