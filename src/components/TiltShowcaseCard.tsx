import { useCallback, useRef, useState, type ReactNode } from 'react';

interface TiltShowcaseCardProps {
  children: ReactNode;
  className?: string;
}

export function TiltShowcaseCard({ children, className = '' }: TiltShowcaseCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const ry = (px - 0.5) * 14;
    const rx = (0.5 - py) * 12;

    setTilt({
      rx,
      ry,
      gx: px * 100,
      gy: py * 100,
      active: true,
    });
  }, []);

  const handleMouseLeave = useCallback(() => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 35, active: false });
  }, []);

  return (
    <div
      style={{ perspective: '1000px' }}
      className="relative"
    >
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          transform: tilt.active
            ? `rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(2)}deg) translateZ(10px) scale3d(1.018, 1.018, 1.018)`
            : 'rotateX(0deg) rotateY(0deg) translateZ(0px) scale3d(1, 1, 1)',
          transformStyle: 'preserve-3d',
          transition: tilt.active
            ? 'transform 120ms ease-out, box-shadow 220ms ease-out, border-color 220ms ease-out'
            : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 320ms ease-out, border-color 320ms ease-out',
        }}
        className={`relative overflow-hidden will-change-transform ${className}`}
      >
        {/* Subtle cursor-following specular sheen for interactive 3D depth */}
        <div
          aria-hidden="true"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(320px circle at ${tilt.gx}% ${tilt.gy}%, rgba(245, 197, 66, 0.14), rgba(255, 255, 255, 0.04) 40%, transparent 72%)`,
            transition: 'opacity 260ms ease',
          }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div
          style={{ transform: 'translateZ(20px)' }}
          className="relative z-10 flex flex-col justify-between h-full"
        >
          {children}
        </div>
      </div>
    </div>
  );
}
