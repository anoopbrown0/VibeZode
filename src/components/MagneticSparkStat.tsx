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
}

const PALETTE = {
  gold: {
    border: 'border-[#D4AF37]/30',
    valueClass: 'bg-gradient-to-b from-[#FFFDF5] via-[#F7E3A8] to-[#D4AF37] bg-clip-text text-transparent',
    labelClass: 'text-[#E7CFA0]',
    bgClass: 'bg-gradient-to-br from-[#231F19]/92 via-[#1A1815]/92 to-[#131210]/94',
  },
  sky: {
    border: 'border-[#38BDF8]/30',
    valueClass: 'bg-gradient-to-b from-white via-[#E0F2FE] to-[#7DD3FC] bg-clip-text text-transparent',
    labelClass: 'text-[#BAE6FD]',
    bgClass: 'bg-gradient-to-br from-[#0F1E3A]/90 to-[#060B17]/92',
  },
  neutral: {
    border: 'border-white/[0.16]',
    valueClass: 'text-white',
    labelClass: 'text-[#CBD5E1]',
    bgClass: 'bg-gradient-to-br from-[#1B1A19]/90 to-[#11100F]/94',
  },
};

export function MagneticSparkStat({
  label,
  value,
  title,
  variant = 'sky',
  labelClassName,
  floatClass = 'animate-stat-float',
  className = '',
}: MagneticSparkStatProps) {
  const palette = PALETTE[variant];

  return (
    <div className={className}>
      <div
        className={`${floatClass} relative h-full overflow-hidden rounded-2xl ${palette.bgClass} border ${palette.border} px-2.5 sm:px-2.5 md:px-3 lg:px-5 py-3 sm:py-3.5 lg:py-4.5 backdrop-blur-md shadow-[0_14px_34px_-20px_rgba(0,0,0,0.68)] transition-transform duration-200 hover:-translate-y-0.5`}
      >
        <div className="relative z-10">
          <p
            className={`text-[9px] sm:text-[9px] md:text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.06em] md:tracking-[0.09em] lg:tracking-[0.12em] truncate ${labelClassName ?? palette.labelClass}`}
          >
            {label}
          </p>
          <p
            title={title}
            className={`font-display text-[1.4rem] sm:text-[1.35rem] md:text-[1.7rem] lg:text-[2.75rem] font-black leading-none tracking-[-0.04em] tabular-nums whitespace-nowrap mt-1.5 ${palette.valueClass}`}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
