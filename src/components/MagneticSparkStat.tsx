import { useEffect, useRef, type RefObject } from 'react';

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

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

const PALETTE = {
  gold: {
    border: 'border-[#D4AF37]/30',
    glow: 'rgba(212, 175, 55, 0.24)',
    arc: '#F5D373',
    arcCore: '#FFF8DC',
    spark: '#FDE68A',
    valueClass: 'bg-gradient-to-b from-[#FFFDF5] via-[#F7E3A8] to-[#D4AF37] bg-clip-text text-transparent',
    labelClass: 'text-[#E7CFA0]',
    bgClass: 'bg-gradient-to-br from-[#231F19]/92 via-[#1A1815]/92 to-[#131210]/94',
  },
  sky: {
    border: 'border-[#38BDF8]/30',
    glow: 'rgba(56, 189, 248, 0.24)',
    arc: '#7DD3FC',
    arcCore: '#F0F9FF',
    spark: '#BAE6FD',
    valueClass: 'bg-gradient-to-b from-white via-[#E0F2FE] to-[#7DD3FC] bg-clip-text text-transparent',
    labelClass: 'text-[#BAE6FD]',
    bgClass: 'bg-gradient-to-br from-[#0F1E3A]/90 to-[#060B17]/92',
  },
  neutral: {
    border: 'border-white/[0.16]',
    glow: 'rgba(226, 232, 240, 0.18)',
    arc: '#E2E8F0',
    arcCore: '#FFFFFF',
    spark: '#F8FAFC',
    valueClass: 'text-white',
    labelClass: 'text-[#CBD5E1]',
    bgClass: 'bg-gradient-to-br from-[#1B1A19]/90 to-[#11100F]/94',
  },
};

function drawLightningArc(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segments: number,
  jitter: number,
  color: string,
  coreColor: string,
  alpha: number
) {
  const pts: Array<{ x: number; y: number }> = [{ x: x1, y: y1 }];
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const bx = x1 + (x2 - x1) * t;
    const by = y1 + (y2 - y1) * t;
    const spread = Math.sin(t * Math.PI) * jitter;
    pts.push({
      x: bx + (Math.random() - 0.5) * spread * 2,
      y: by + (Math.random() - 0.5) * spread * 2,
    });
  }
  pts.push({ x: x2, y: y2 });

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.globalAlpha = alpha * 0.55;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.globalAlpha = alpha;
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.restore();
}

export function MagneticSparkStat({
  label,
  value,
  title,
  variant = 'sky',
  labelClassName,
  floatClass = 'animate-stat-float',
  className = '',
  containerRef,
  attractStrength = 24,
}: MagneticSparkStatProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLParagraphElement | null>(null);
  const valueRef = useRef<HTMLParagraphElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const magnetRef = useRef<{
    tx: number;
    ty: number;
    trx: number;
    try: number;
    cx: number;
    cy: number;
    crx: number;
    cry: number;
    vx: number;
    vy: number;
    cvx: number;
    cvy: number;
    prox: number;
    cprox: number;
    gx: number;
    gy: number;
    active: boolean;
  }>({
    tx: 0,
    ty: 0,
    trx: 0,
    try: 0,
    cx: 0,
    cy: 0,
    crx: 0,
    cry: 0,
    vx: 0,
    vy: 0,
    cvx: 0,
    cvy: 0,
    prox: 0,
    cprox: 0,
    gx: 50,
    gy: 50,
    active: false,
  });
  const sparksRef = useRef<SparkParticle[]>([]);

  const palette = PALETTE[variant];

  const ensureLoop = () => {
    if (rafRef.current !== null) return;
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const tick = () => {
      const wrapper = wrapperRef.current;
      const labelEl = labelRef.current;
      const valueEl = valueRef.current;
      const glowEl = glowRef.current;
      const canvas = canvasRef.current;
      const card = cardRef.current;
      if (!wrapper || !canvas || !card) {
        rafRef.current = null;
        return;
      }

      // Smooth magnetic attraction toward cursor and silky damped return to origin
      const m = magnetRef.current;
      const ease = m.active ? 0.16 : 0.085;
      m.cx += (m.tx - m.cx) * ease;
      m.cy += (m.ty - m.cy) * ease;
      m.crx += (m.trx - m.crx) * ease;
      m.cry += (m.try - m.cry) * ease;
      m.cvx += (m.vx - m.cvx) * ease;
      m.cvy += (m.vy - m.cvy) * ease;
      m.cprox += (m.prox - m.cprox) * (m.active ? 0.14 : 0.08);

      const settled =
        !m.active &&
        Math.abs(m.cx) < 0.04 &&
        Math.abs(m.cy) < 0.04 &&
        Math.abs(m.crx) < 0.02 &&
        Math.abs(m.cry) < 0.02 &&
        Math.abs(m.cvx) < 0.04 &&
        Math.abs(m.cvy) < 0.04 &&
        m.cprox < 0.01;

      if (settled) {
        m.cx = 0;
        m.cy = 0;
        m.crx = 0;
        m.cry = 0;
        m.cvx = 0;
        m.cvy = 0;
        m.cprox = 0;
        wrapper.style.transform = '';
        if (labelEl) labelEl.style.transform = '';
        if (valueEl) valueEl.style.transform = '';
        if (glowEl) glowEl.style.opacity = '0';
      } else {
        wrapper.style.transform = `perspective(760px) translate3d(${m.cx.toFixed(2)}px, ${m.cy.toFixed(2)}px, 0) rotateY(${m.cry.toFixed(2)}deg) rotateX(${m.crx.toFixed(2)}deg)`;
        if (labelEl) {
          labelEl.style.transform = `translate3d(${(m.cvx * 0.45).toFixed(2)}px, ${(m.cvy * 0.45).toFixed(2)}px, 0)`;
        }
        if (valueEl) {
          valueEl.style.transform = `translate3d(${m.cvx.toFixed(2)}px, ${m.cvy.toFixed(2)}px, 0)`;
        }
        if (glowEl) {
          glowEl.style.opacity = m.cprox.toFixed(3);
          glowEl.style.background = `radial-gradient(190px circle at ${m.gx.toFixed(1)}% ${m.gy.toFixed(1)}%, ${palette.glow}, transparent 72%)`;
        }
      }

      // Canvas magnetic sparks & arcs when hovering directly on the card
      const ptr = pointerRef.current;
      if (ptr.active || sparksRef.current.length > 0) {
        const rect = card.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.max(1, Math.round(rect.width * dpr));
        const targetH = Math.max(1, Math.round(rect.height * dpr));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, rect.width, rect.height);

          if (ptr.active) {
            const grad = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, 92);
            grad.addColorStop(0, palette.glow);
            grad.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, rect.width, rect.height);

            if (sparksRef.current.length < 22 && Math.random() < 0.72) {
              const edgeAngle = Math.random() * Math.PI * 2;
              const dist = 28 + Math.random() * 52;
              const sx = Math.max(6, Math.min(rect.width - 6, ptr.x + Math.cos(edgeAngle) * dist));
              const sy = Math.max(6, Math.min(rect.height - 6, ptr.y + Math.sin(edgeAngle) * dist));
              sparksRef.current.push({
                x: sx,
                y: sy,
                vx: (ptr.x - sx) * 0.04 + (Math.random() - 0.5) * 0.8,
                vy: (ptr.y - sy) * 0.04 + (Math.random() - 0.5) * 0.8,
                life: 0,
                maxLife: 18 + Math.random() * 18,
                size: 1 + Math.random() * 1.4,
              });
            }

            const anchors = [
              { x: rect.width * 0.25, y: 0 },
              { x: rect.width * 0.75, y: 0 },
              { x: rect.width * 0.5, y: rect.height },
              { x: 0, y: rect.height * 0.5 },
              { x: rect.width, y: rect.height * 0.5 },
            ];
            anchors
              .map((a) => ({ ...a, d: Math.hypot(a.x - ptr.x, a.y - ptr.y) }))
              .sort((a, b) => a.d - b.d)
              .slice(0, 2)
              .forEach((a, idx) => {
                if (Math.random() < (idx === 0 ? 0.52 : 0.26)) {
                  drawLightningArc(
                    ctx,
                    a.x,
                    a.y,
                    ptr.x,
                    ptr.y,
                    6,
                    10,
                    palette.arc,
                    palette.arcCore,
                    idx === 0 ? 0.65 : 0.36
                  );
                }
              });
          }

          const alive: SparkParticle[] = [];
          for (const s of sparksRef.current) {
            s.life += 1;
            if (s.life >= s.maxLife) continue;
            if (ptr.active) {
              s.vx += (ptr.x - s.x) * 0.008;
              s.vy += (ptr.y - s.y) * 0.008;
            }
            s.vx *= 0.94;
            s.vy *= 0.94;
            s.x += s.vx;
            s.y += s.vy;

            const alpha = (1 - s.life / s.maxLife) * 0.85;
            ctx.fillStyle = palette.spark;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
            ctx.fill();
            alive.push(s);
          }
          ctx.globalAlpha = 1;
          sparksRef.current = alive;

          if (!ptr.active && alive.length === 0) {
            ctx.clearRect(0, 0, rect.width, rect.height);
          }
        }
      }

      if (m.active || !settled || ptr.active || sparksRef.current.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    const container = containerRef?.current;
    if (!container) return;

    const resetMagnet = () => {
      const m = magnetRef.current;
      m.active = false;
      m.tx = 0;
      m.ty = 0;
      m.trx = 0;
      m.try = 0;
      m.vx = 0;
      m.vy = 0;
      m.prox = 0;
      ensureLoop();
    };

    const onContainerMove = (e: PointerEvent | MouseEvent) => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const wrapper = wrapperRef.current;
      if (!wrapper) return;

      const cRect = container.getBoundingClientRect();
      const wRect = wrapper.getBoundingClientRect();
      const m = magnetRef.current;

      // Measure resting center without feedback from the active magnetic offset
      const restX = wRect.left + wRect.width / 2 - m.cx;
      const restY = wRect.top + wRect.height / 2 - m.cy;
      const dx = e.clientX - restX;
      const dy = e.clientY - restY;
      const dist = Math.hypot(dx, dy);

      // Map cursor position into card percentage so the ambient glow faces the cursor
      m.gx = Math.max(-25, Math.min(125, ((e.clientX - wRect.left) / Math.max(wRect.width, 1)) * 100));
      m.gy = Math.max(-25, Math.min(125, ((e.clientY - wRect.top) / Math.max(wRect.height, 1)) * 100));

      const falloff = Math.max(cRect.width * 0.85, 420);
      const norm = Math.min(1, dist / falloff);
      m.prox = 0.25 + 0.75 * (1 - norm);

      if (dist < 0.5) {
        m.tx = 0;
        m.ty = 0;
        m.trx = 0;
        m.try = 0;
        m.vx = 0;
        m.vy = 0;
      } else {
        const pull = Math.min(attractStrength, dist * 0.18) * (0.62 + 0.38 * (1 - norm));
        const angle = Math.atan2(dy, dx);
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);

        m.tx = dirX * pull;
        m.ty = dirY * pull * 0.85;
        // Distinct inner stat-number pull toward cursor, safely clamped inside card padding
        const numPull = Math.min(8.5, dist * 0.08) * (0.6 + 0.4 * (1 - norm));
        m.vx = Math.max(-8.5, Math.min(8.5, dirX * numPull));
        m.vy = Math.max(-5.5, Math.min(5.5, dirY * numPull * 0.72));

        m.try = Math.max(-6.5, Math.min(6.5, (dx / Math.max(wRect.width, 200)) * 4));
        m.trx = Math.max(-6.5, Math.min(6.5, -(dy / Math.max(wRect.height, 120)) * 4));
      }
      m.active = true;
      ensureLoop();
    };

    container.addEventListener('pointermove', onContainerMove, { passive: true });
    container.addEventListener('pointerleave', resetMagnet);
    document.documentElement.addEventListener('mouseleave', resetMagnet);
    window.addEventListener('blur', resetMagnet);

    return () => {
      container.removeEventListener('pointermove', onContainerMove);
      container.removeEventListener('pointerleave', resetMagnet);
      document.documentElement.removeEventListener('mouseleave', resetMagnet);
      window.removeEventListener('blur', resetMagnet);
    };
  }, [containerRef, attractStrength]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    pointerRef.current = { x, y, active: true };

    if (!containerRef?.current) {
      const nx = (x / rect.width - 0.5) * 2;
      const ny = (y / rect.height - 0.5) * 2;
      const m = magnetRef.current;
      m.tx = nx * 8;
      m.ty = ny * 6;
      m.vx = nx * 4.5;
      m.vy = ny * 3;
      m.try = nx * 4.5;
      m.trx = -ny * 4.5;
      m.gx = (x / rect.width) * 100;
      m.gy = (y / rect.height) * 100;
      m.prox = 1;
      m.active = true;
    }

    ensureLoop();
  };

  const handleMouseLeave = () => {
    pointerRef.current.active = false;
    if (!containerRef?.current) {
      const m = magnetRef.current;
      m.active = false;
      m.tx = 0;
      m.ty = 0;
      m.trx = 0;
      m.try = 0;
      m.vx = 0;
      m.vy = 0;
      m.prox = 0;
    }
    ensureLoop();
  };

  return (
    <div ref={wrapperRef} className={`will-change-transform ${className}`}>
      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className={`${floatClass} relative h-full overflow-hidden rounded-2xl ${palette.bgClass} border ${palette.border} px-2.5 sm:px-4 lg:px-5 py-3 sm:py-4.5 backdrop-blur-md shadow-[0_14px_34px_-20px_rgba(0,0,0,0.68)] transition-colors duration-300`}
      >
        {/* Ambient magnetic glow that tracks the cursor from anywhere on the banner */}
        <div
          ref={glowRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300"
        />
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full"
        />
        <div className="relative z-10">
          <p
            ref={labelRef}
            className={`will-change-transform text-[9.5px] sm:text-[10.5px] lg:text-[11px] font-bold uppercase tracking-[0.09em] sm:tracking-[0.12em] truncate ${labelClassName ?? palette.labelClass}`}
          >
            {label}
          </p>
          <p
            ref={valueRef}
            title={title}
            className={`will-change-transform font-display text-[1.45rem] sm:text-[2.25rem] lg:text-[2.75rem] font-black leading-none tracking-[-0.04em] tabular-nums whitespace-nowrap mt-1.5 ${palette.valueClass}`}
          >
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}
