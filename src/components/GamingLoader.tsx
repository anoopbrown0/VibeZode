import { BrandMark } from './BrandLogo';

interface GamingLoaderProps {
  fullscreen?: boolean;
  className?: string;
}

export function GamingLoader({ fullscreen = false, className = '' }: GamingLoaderProps) {
  return (
    <div
      role="status"
      aria-label="Loading VibeZode"
      className={`flex flex-col items-center justify-center gap-6 select-none ${
        fullscreen
          ? 'min-h-screen w-full bg-[#020B24]'
          : 'min-h-[55vh] w-full'
      } ${className}`}
    >
      <div className="relative flex items-center justify-center">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute w-24 h-24 rounded-full bg-[#38BDF8]/18 blur-2xl vz-mark-glow"
        />
        <BrandMark
          className={`relative w-14 h-9 vz-loader-mark ${
            fullscreen
              ? 'text-white drop-shadow-[0_0_16px_rgba(125,211,252,0.45)]'
              : 'text-[#0A0F1D] dark:text-white drop-shadow-[0_0_14px_rgba(56,189,248,0.28)]'
          }`}
        />
      </div>

      <div className="flex items-center gap-2.5" aria-hidden="true">
        <span className="vz-loader-dot vz-dot-1" />
        <span className="vz-loader-dot vz-dot-2" />
        <span className="vz-loader-dot vz-dot-3" />
        <span className="vz-loader-dot vz-dot-4" />
      </div>
    </div>
  );
}
