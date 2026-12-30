import { useEffect, useRef } from 'react';

interface GraphNode {
  x: number;
  y: number;
  r: number;
  hub: boolean;
  phase: number;
}

/**
 * Deep obsidian-blue knowledge graph hero backdrop used in Game and App sections.
 * Keeps the constellation geometry fixed in place with subtle low opacity,
 * lightweight cursor proximity links (zero idle CPU), crisp blueprint grid lines,
 * and a softly faded binary wave separator.
 */
export function NightMountainBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const baseCanvas = document.createElement('canvas');
    const baseCtx = baseCanvas.getContext('2d');
    if (!baseCtx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let nodes: GraphNode[] = [];
    let rafId = 0;
    const pointer = { x: 0, y: 0, active: false };

    // Deterministic seeded PRNG so the constellation always looks balanced
    const seeded = (i: number) => {
      const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };

    const drawFrame = () => {
      rafId = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(baseCanvas, 0, 0, width, height);

      if (!pointer.active) return;

      const linkDist = width < 640 ? 120 : 155;
      ctx.lineWidth = 0.95;
      for (const n of nodes) {
        const dist = Math.hypot(pointer.x - n.x, pointer.y - n.y);
        if (dist < linkDist) {
          const alpha = (1 - dist / linkDist) * 0.42;
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(n.x, n.y);
          ctx.strokeStyle = `rgba(125, 211, 252, ${alpha.toFixed(3)})`;
          ctx.stroke();
        }
      }

      const cursorGlow = ctx.createRadialGradient(
        pointer.x,
        pointer.y,
        0,
        pointer.x,
        pointer.y,
        46
      );
      cursorGlow.addColorStop(0, 'rgba(125, 211, 252, 0.18)');
      cursorGlow.addColorStop(1, 'rgba(29, 107, 255, 0)');
      ctx.fillStyle = cursorGlow;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, 46, 0, Math.PI * 2);
      ctx.fill();
    };

    const scheduleFrame = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    const buildStaticGraph = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      canvas.width = pw;
      canvas.height = ph;
      baseCanvas.width = pw;
      baseCanvas.height = ph;
      baseCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      baseCtx.clearRect(0, 0, width, height);

      const count = width < 640 ? 24 : width < 1024 ? 36 : 48;
      nodes = Array.from({ length: count }, (_, idx) => {
        const isHub = idx % 8 === 0;
        const r1 = seeded(idx * 3 + 1);
        const r2 = seeded(idx * 3 + 2);
        const r3 = seeded(idx * 3 + 3);
        const band = idx % 3 === 0 ? 0.42 + r1 * 0.48 : 0.05 + r1 * 0.9;
        return {
          x: band * width,
          y: 0.1 * height + r2 * (height * 0.72),
          r: isHub ? 3 : 1.3 + r3 * 1.3,
          hub: isHub,
          phase: r3 * Math.PI * 2,
        };
      });

      const maxDist = width < 640 ? 115 : 155;

      // Dashed geometric rings around hub nodes
      for (const n of nodes) {
        if (!n.hub) continue;
        baseCtx.save();
        baseCtx.translate(n.x, n.y);
        baseCtx.rotate(n.phase);
        baseCtx.beginPath();
        baseCtx.setLineDash([4, 5]);
        baseCtx.arc(0, 0, 16, 0, Math.PI * 2);
        baseCtx.strokeStyle = 'rgba(105, 200, 255, 0.28)';
        baseCtx.lineWidth = 1;
        baseCtx.stroke();

        baseCtx.setLineDash([12, 16]);
        baseCtx.beginPath();
        baseCtx.arc(0, 0, 25, 0, Math.PI * 2);
        baseCtx.strokeStyle = 'rgba(56, 130, 255, 0.16)';
        baseCtx.lineWidth = 0.85;
        baseCtx.stroke();
        baseCtx.restore();
      }

      // Network edges
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (a.hub || b.hub ? 0.34 : 0.2);
            baseCtx.beginPath();
            baseCtx.setLineDash((i + j) % 4 === 0 ? [3, 5] : []);
            baseCtx.moveTo(a.x, a.y);
            baseCtx.lineTo(b.x, b.y);
            baseCtx.strokeStyle = `rgba(96, 180, 255, ${alpha.toFixed(3)})`;
            baseCtx.lineWidth = a.hub || b.hub ? 1.05 : 0.75;
            baseCtx.stroke();
          }
        }
      }
      baseCtx.setLineDash([]);

      // Glowing nodes
      for (const n of nodes) {
        const haloR = n.hub ? 11 : 5;
        const grad = baseCtx.createRadialGradient(n.x, n.y, 0, n.x, n.y, haloR);
        grad.addColorStop(0, n.hub ? 'rgba(125, 211, 252, 0.58)' : 'rgba(125, 211, 252, 0.42)');
        grad.addColorStop(1, 'rgba(29, 107, 255, 0)');
        baseCtx.fillStyle = grad;
        baseCtx.beginPath();
        baseCtx.arc(n.x, n.y, haloR, 0, Math.PI * 2);
        baseCtx.fill();

        baseCtx.beginPath();
        baseCtx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        baseCtx.fillStyle = n.hub ? 'rgba(224, 242, 254, 0.92)' : 'rgba(147, 197, 253, 0.72)';
        baseCtx.fill();
      }

      drawFrame();
    };

    const handleMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (inside) {
        pointer.x = e.clientX - rect.left;
        pointer.y = e.clientY - rect.top;
        pointer.active = true;
        scheduleFrame();
      } else if (pointer.active) {
        pointer.active = false;
        scheduleFrame();
      }
    };

    const handleLeave = () => {
      if (!pointer.active) return;
      pointer.active = false;
      scheduleFrame();
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(buildStaticGraph, 150);
    };

    buildStaticGraph();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', handleMove, { passive: true });
    document.addEventListener('pointerleave', handleLeave);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(resizeTimer);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', handleMove);
      document.removeEventListener('pointerleave', handleLeave);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#010514] via-[#03102F] to-[#051B4D]">
        {/* Subtle architectural blueprint grid */}
        <div
          className="absolute inset-0 opacity-[0.10]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(56, 189, 248, 0.18) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.16) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            maskImage:
              'radial-gradient(ellipse 88% 92% at 60% 42%, #000 0%, rgba(0,0,0,0.45) 68%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 88% 92% at 60% 42%, #000 0%, rgba(0,0,0,0.45) 68%, transparent 100%)',
          }}
        />

        {/* Fast zero-filter radial ambient glows */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(ellipse 45% 58% at 54% 12%, rgba(29,107,255,0.14), transparent 70%), radial-gradient(ellipse 40% 50% at 86% 85%, rgba(14,165,233,0.11), transparent 70%), radial-gradient(ellipse 35% 48% at 5% 28%, rgba(11,69,214,0.10), transparent 70%)',
          }}
        />

        {/* Mobile-only concentric dashed geometric circles */}
        <svg
          viewBox="0 0 1440 340"
          preserveAspectRatio="xMidYMax slice"
          className="md:hidden absolute inset-0 w-full h-full opacity-25"
        >
          <g fill="none" stroke="#60B4FF">
            <circle cx="820" cy="185" r="165" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="6 8" />
            <circle cx="820" cy="185" r="250" strokeOpacity="0.11" strokeWidth="1" strokeDasharray="3 10" />
          </g>
        </svg>

        {/* Reduced-opacity fixed constellation canvas with cursor proximity lines */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full opacity-50" />

        {/* Gentle readability vignette behind headline & tool icons */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_48%_78%_at_26%_44%,rgba(1,5,20,0.58),transparent_80%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#010514]/38 via-transparent to-transparent" />
      </div>

      {/* Crisp static rolling wave separation + fading electric-blue binary 0/1 matrix */}
      <BinaryWaveSeparator />
    </div>
  );
}

/**
 * Renders a static organic rolling wave carving cleanly along the bottom of the dark-blue hero,
 * with crisp electric-blue binary 0/1 columns fading smoothly down into the page background.
 */
function BinaryWaveSeparator() {
  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;

    const getWaveY = (x: number, w: number, baseY: number, amp: number): number => {
      const t = x / Math.max(1, w);
      const wave =
        Math.sin(t * Math.PI * 6.0 - 0.5) * 0.42 +
        Math.sin(t * Math.PI * 10.6 + 1.15) * 0.34 +
        Math.cos(t * Math.PI * 16.4 - 0.4) * 0.18 +
        Math.sin(t * Math.PI * 2.8 + 0.8) * 0.16;
      return baseY + wave * amp;
    };

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const nextW = Math.max(1, Math.round(rect.width));
      const nextH = Math.max(1, Math.round(rect.height));

      if (nextW !== width || nextH !== height) {
        width = nextW;
        height = nextH;
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const isDark = document.documentElement.classList.contains('dark');
      const pageBg = isDark ? '#060913' : '#FFFFFF';

      const baseY = width < 640 ? 22 : 24;
      const amp = width < 640 ? 11 : 17;
      const stepX = width < 640 ? 3 : 4;
      const darkEdgeY = (width < 640 ? 44 : 46) + 1.5;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, darkEdgeY);
      for (let x = 0; x <= width + stepX; x += stepX) {
        ctx.lineTo(x, getWaveY(x, width, baseY, amp));
      }
      ctx.lineTo(width, darkEdgeY);
      ctx.closePath();
      ctx.fillStyle = pageBg;
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height + 2);
      for (let x = 0; x <= width + stepX; x += stepX) {
        ctx.lineTo(x, getWaveY(x, width, baseY, amp));
      }
      ctx.lineTo(width, height + 2);
      ctx.closePath();
      ctx.clip();

      const colW = width < 640 ? 8 : 9;
      const rowH = width < 640 ? 9 : 10;
      const fadeLen = width < 640 ? 64 : 74;
      const cols = Math.ceil(width / colW);
      const maxRows = Math.ceil(height / rowH);

      ctx.font = `700 ${width < 640 ? 7.5 : 8}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';

      for (let c = 0; c < cols; c++) {
        const x = c * colW + colW * 0.5;
        const wy = getWaveY(x, width, baseY, amp);
        const startRow = Math.max(0, Math.floor((wy - 1) / rowH));

        for (let r = startRow; r < maxRows; r++) {
          const y = r * rowH;
          const dist = y - wy;
          if (dist < -2) continue;

          const norm = Math.min(1, Math.max(0, dist / fadeLen));
          const alpha = Math.pow(1 - norm, 1.85);
          if (alpha < 0.04) break;

          const seed = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
          const frac = seed - Math.floor(seed);
          const bit = frac > 0.48 ? 1 : 0;

          if (isDark) {
            const g = Math.round(145 + (1 - norm) * 65);
            ctx.fillStyle = `rgba(56, ${g}, 248, ${(alpha * 0.22).toFixed(3)})`;
          } else {
            const rCol = Math.round(29 + norm * 35);
            const gCol = Math.round(98 + norm * 48);
            const bCol = Math.round(255 - norm * 10);
            ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${(alpha * 0.22).toFixed(3)})`;
          }

          ctx.fillText(bit === 1 ? '1' : '0', x, y);
        }
      }

      ctx.restore();
    };

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(draw, 150);
    };

    draw();
    window.addEventListener('resize', onResize, { passive: true });

    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      observer.disconnect();
    };
  }, []);

  return (
    <canvas
      ref={waveCanvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[-62px] sm:bottom-[-66px] w-full h-[106px] sm:h-[112px]"
    />
  );
}
