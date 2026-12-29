import { useEffect, useRef } from 'react';

interface PaletteColor {
  rgb: string;
}

interface IconDef {
  strokePaths: string[];
  circles?: Array<{ cx: number; cy: number; r: number; fill?: boolean }>;
  rects?: Array<{ x: number; y: number; w: number; h: number; rx: number }>;
}

const PALETTE: readonly PaletteColor[] = [
  { rgb: '253, 230, 138' }, // Warm gold
  { rgb: '245, 197, 66' },  // Championship gold
  { rgb: '254, 240, 138' }, // Pale champagne gold
  { rgb: '186, 230, 253' }, // Crisp sky accent
  { rgb: '226, 232, 240' }, // Polished silver
  { rgb: '253, 186, 116' }, // Subtle bronze
];

// Winning, championship, and trophy vector symbols on a 24x24 grid
const ICON_DEFS: readonly IconDef[] = [
  // Championship Trophy Cup
  {
    strokePaths: [
      'M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z',
    ],
  },
  // Royal Crown
  { strokePaths: ['M3 18h18l-2-10-4.5 4L12 5l-2.5 7L5 8l-2 10Z', 'M5 21h14'] },
  // Winner Medal with Ribbons
  {
    strokePaths: ['M8 2h8l-2.5 6.5h-3L8 2Z', 'M10 14l2-1.5 0 3.5'],
    circles: [{ cx: 12, cy: 15, r: 5.5 }],
  },
  // Award Ribbon Rosette
  {
    strokePaths: ['m8.2 14.2-1.2 7.8 5-2.6 5 2.6-1.2-7.8'],
    circles: [{ cx: 12, cy: 9.2, r: 5.8 }],
  },
  // Victory Star
  {
    strokePaths: ['m12 2.5 2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5L2.6 9.3l6.5-.9L12 2.5Z'],
  },
  // Winner Podium (1st / 2nd / 3rd)
  {
    strokePaths: ['M3 20v-6h5v6M8 20V8h8v12M16 20v-9h5v9M2 20h20'],
  },
  // Victory Flag
  {
    strokePaths: ['M5 21V3.5M5 4h13l-2.8 4L18 12H5'],
  },
  // Champion Shield with Star Dot
  {
    strokePaths: ['M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z', 'M12 8v5M9.5 10.5h5'],
  },
  // Classic Cup (Minimal Chalice)
  {
    strokePaths: ['M7 4h10v5a5 5 0 0 1-10 0V4ZM12 14v5M8.5 20h7'],
  },
  // Laurel Wreath / Winner Circle
  {
    strokePaths: [
      'M8 19c-3-2-4.5-5.5-4-9.2C4.4 6.8 6.4 4.3 9 3',
      'M16 19c3-2 4.5-5.5 4-9.2-.4-3-2.4-5.5-5-6.8',
      'M9.5 12l1.8 1.8 3.6-3.8',
    ],
  },
  // Diamond Gem Award
  {
    strokePaths: ['M6 3h12l4 6-10 12L2 9l4-6ZM2 9h20M10 3l-2 6 4 12 4-12-2-6'],
  },
  // Checkered / Ranked Crest Banner
  {
    strokePaths: ['M5 3h14v13l-7 4-7-4V3Z', 'm9.5 10.2 1.8 1.8 3.5-3.6'],
  },
];

function hash(a: number, b: number, seed: number): number {
  let h = (a * 374761393 + b * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

function buildCompiledIcons() {
  return ICON_DEFS.map((def) => ({
    stroke: def.strokePaths.map((d) => new Path2D(d)),
    circles: (def.circles ?? []).map((c) => ({ ...c, fill: Boolean(c.fill) })),
    rects: def.rects ?? [],
  }));
}

function drawCompiledIcon(
  ctx: CanvasRenderingContext2D,
  compiled: ReturnType<typeof buildCompiledIcons>[number],
  strokeColor: string
) {
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  for (const p of compiled.stroke) {
    ctx.stroke(p);
  }
  for (const r of compiled.rects) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(r.x, r.y, r.w, r.h, r.rx);
    } else {
      ctx.rect(r.x, r.y, r.w, r.h);
    }
    ctx.stroke();
  }
  for (const c of compiled.circles) {
    ctx.beginPath();
    ctx.arc(c.cx, c.cy, c.r, 0, Math.PI * 2);
    if (c.fill) ctx.fill();
    else ctx.stroke();
  }
}

export function LeaderboardMountainBackdrop() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || typeof Path2D === 'undefined') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const compiledIcons = buildCompiledIcons();
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 1;
    let height = 1;
    let dpr = 1;
    let colsStep = 18;
    let rowsStep = 17;
    let iconSize = 10.5;
    let rows = 1;
    let cols = 1;
    let wrapHeight = 17;
    const seed = 41;

    const measure = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      const isMobile = width < 640;
      colsStep = isMobile ? 16 : 18;
      rowsStep = isMobile ? 15 : 17;
      iconSize = isMobile ? 9.5 : 10.5;
      rows = Math.ceil(height / rowsStep) + 2;
      cols = Math.ceil(width / colsStep) + 2;
      wrapHeight = rows * rowsStep;
    };

    const drawFrame = (driftY: number, elapsedSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const scale = iconSize / 24;

      for (let r = 0; r < rows; r++) {
        const baseY = r * rowsStep;
        // Seamless upward scroll wrapping cleanly modulo total grid height
        let y = ((baseY - driftY) % wrapHeight + wrapHeight) % wrapHeight - rowsStep * 0.5;
        if (y < -rowsStep || y > height + rowsStep) continue;

        const xOffset = r % 2 === 1 ? colsStep * 0.5 : 0;

        // Smooth continuous upward fade-out (peak 10% opacity fading toward 0 as icons rise)
        const vNorm = Math.max(0, Math.min(1, y / height));
        const topFade = Math.pow(vNorm, 1.35);
        // Gentle entry fade near the bottom edge so wrapped icons never pop in
        const bottomFade = Math.max(0, Math.min(1, (height + rowsStep * 0.4 - y) / (rowsStep * 2.2)));
        const verticalFade = topFade * bottomFade;
        if (verticalFade <= 0.015) continue;

        for (let c = -1; c < cols; c++) {
          const x = colsStep * 0.5 + c * colsStep + xOffset;
          if (x < -colsStep || x > width + colsStep) continue;

          const h = hash(c + 300, r + 120, seed);
          const icon = compiledIcons[h % compiledIcons.length];
          const pal = PALETTE[(h >>> 5) % PALETTE.length];

          // Subtle per-icon pulse so the floating field feels organic while staying <= 10%
          const phase = ((h >>> 9) % 628) / 100;
          const pulse = prefersReducedMotion
            ? 1
            : 0.72 + 0.28 * Math.sin(elapsedSec * 1.15 + phase);
          const alpha = 0.1 * verticalFade * pulse;
          if (alpha <= 0.002) continue;

          const rotateRad = ((((h >>> 13) % 11) - 5) * 1.8 * Math.PI) / 180;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(rotateRad);
          ctx.scale(scale, scale);
          ctx.translate(-12, -12);
          ctx.lineWidth = 2.05;
          drawCompiledIcon(ctx, icon, `rgba(${pal.rgb}, ${alpha.toFixed(3)})`);
          ctx.restore();
        }
      }
    };

    measure();
    drawFrame(0, 0);

    const ro = new ResizeObserver(() => {
      measure();
      if (prefersReducedMotion) drawFrame(0, 0);
    });
    ro.observe(container);

    // Continuous calm upward float animation (skipped when reduced motion is requested)
    let floatRafId = 0;
    const speedPxPerSec = 14;
    const startTime = performance.now();

    if (!prefersReducedMotion) {
      const tick = (now: number) => {
        const elapsedSec = (now - startTime) / 1000;
        drawFrame(elapsedSec * speedPxPerSec, elapsedSec);
        floatRafId = window.requestAnimationFrame(tick);
      };
      floatRafId = window.requestAnimationFrame(tick);
    }

    // Fade icons out smoothly as the user scrolls down / the banner moves up
    let scrollRafId = 0;
    const updateScrollFade = () => {
      scrollRafId = 0;
      const rect = container.getBoundingClientRect();
      const bannerHeight = Math.max(1, rect.height);
      const scrolledPast = Math.max(0, -rect.top);
      const fadeProgress = Math.min(1, scrolledPast / (bannerHeight * 0.85));
      container.style.opacity = (1 - fadeProgress).toFixed(3);
    };

    const onScroll = () => {
      if (!scrollRafId) {
        scrollRafId = window.requestAnimationFrame(updateScrollFade);
      }
    };

    updateScrollFade();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      ro.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (floatRafId) window.cancelAnimationFrame(floatRafId);
      if (scrollRafId) window.cancelAnimationFrame(scrollRafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 overflow-hidden transition-opacity duration-75"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
