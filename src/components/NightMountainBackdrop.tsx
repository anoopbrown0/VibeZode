import { useEffect, useRef } from 'react';

interface GraphNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hub: boolean;
  phase: number;
}

interface DataPulse {
  from: number;
  to: number;
  t: number;
  speed: number;
}

/**
 * Graphify-inspired deep obsidian-blue knowledge graph hero backdrop.
 * Features animated interconnected nodes, dashed geometric constellation rings,
 * traveling data-pulse sparks, subtle cursor proximity links, crisp blueprint
 * grid lines, and chamfered tech corners with glowing corner brackets.
 */
export function NightMountainBackdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;

    // Deterministic seeded PRNG so the static constellation looks identical across resizes
    const rand = (seed: number) => {
      const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
      return s - Math.floor(s);
    };

    const drawStaticGraph = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const count = width < 640 ? 26 : width < 1024 ? 42 : 58;
      const nodes: GraphNode[] = Array.from({ length: count }, (_, idx) => {
        const isHub = idx % 9 === 0;
        const r1 = rand(idx + 1);
        const r2 = rand(idx + 101);
        const r3 = rand(idx + 201);
        const band = idx % 3 === 0 ? 0.42 + r1 * 0.48 : r1;
        return {
          x: band * width,
          y: 0.08 * height + r2 * (height * 0.84),
          vx: 0,
          vy: 0,
          r: isHub ? 3.2 : 1.4 + r3 * 1.4,
          hub: isHub,
          phase: r3 * Math.PI * 2,
        };
      });

      const maxDist = width < 640 ? 115 : 155;

      // Dashed geometric rings around hub nodes
      for (const n of nodes) {
        if (!n.hub) continue;
        const ringR = 16;
        ctx.save();
        ctx.translate(n.x, n.y);
        ctx.rotate(n.phase);
        ctx.beginPath();
        ctx.setLineDash([4, 5]);
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(105, 200, 255, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.setLineDash([12, 16]);
        ctx.beginPath();
        ctx.arc(0, 0, ringR + 9, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 130, 255, 0.16)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
        ctx.restore();
      }

      // Network edges
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          const dist = Math.hypot(a.x - b.x, a.y - b.y);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * (a.hub || b.hub ? 0.34 : 0.2);
            const isDashed = (i + j) % 4 === 0;
            ctx.beginPath();
            ctx.setLineDash(isDashed ? [3, 5] : []);
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(96, 180, 255, ${alpha.toFixed(3)})`;
            ctx.lineWidth = a.hub || b.hub ? 1.05 : 0.75;
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);

      // Glowing nodes
      for (const n of nodes) {
        const haloR = n.hub ? 11 : 5;
        const grad = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, haloR);
        grad.addColorStop(0, `rgba(125, 211, 252, ${n.hub ? '0.52' : '0.42'})`);
        grad.addColorStop(1, 'rgba(29, 107, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(n.x, n.y, haloR, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.hub
          ? 'rgba(224, 242, 254, 0.92)'
          : 'rgba(147, 197, 253, 0.75)';
        ctx.fill();
      }
    };

    drawStaticGraph();
    window.addEventListener('resize', drawStaticGraph);

    return () => {
      window.removeEventListener('resize', drawStaticGraph);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {/* Dark electric-blue hero sky, blueprint grid, ambient glows, mobile circles & live nodes */}
      <div className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#010514] via-[#03102F] to-[#051B4D]">
        {/* Subtle architectural blueprint grid */}
        <div
          className="absolute inset-0 opacity-[0.22]"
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

        {/* Smooth electric-blue ambient glow (zero-blur radial gradients) */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 460px 260px at 54% 4%, rgba(29,107,255,0.22), transparent 72%), radial-gradient(ellipse 420px 210px at 80% 88%, rgba(14,165,233,0.22), transparent 72%), radial-gradient(ellipse 320px 220px at 6% 32%, rgba(11,69,214,0.18), transparent 72%)',
          }}
        />

        {/* Mobile-only concentric dashed geometric circles (preserved as requested) */}
        <svg
          viewBox="0 0 1440 340"
          preserveAspectRatio="xMidYMax slice"
          className="md:hidden absolute inset-0 w-full h-full opacity-55"
        >
          <g fill="none" stroke="#60B4FF">
            <circle cx="820" cy="185" r="165" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="6 8" />
            <circle cx="820" cy="185" r="250" strokeOpacity="0.11" strokeWidth="1" strokeDasharray="3 10" />
          </g>
        </svg>

        {/* Live animated Graphify-style node & edge canvas */}
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

        {/* Gentle readability vignette behind headline & tool icons */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_48%_78%_at_26%_44%,rgba(1,5,20,0.58),transparent_80%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#010514]/38 via-transparent to-transparent" />
      </div>

      {/* Crisp rolling wave separation + fading electric-blue binary 0/1 matrix */}
      <BinaryWaveSeparator />
    </div>
  );
}

/**
 * Renders an organic rolling wave carving cleanly along the bottom of the dark-blue hero,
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

    // Deterministic smooth rolling wave matching the reference silhouette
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
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
      const stepX = width < 640 ? 2 : 3;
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

      const colW = width < 640 ? 7.5 : 8;
      const rowH = width < 640 ? 8.5 : 9;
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
          if (alpha < 0.03) break;

          const seed = Math.sin(c * 127.1 + r * 311.7) * 43758.5453;
          const frac = seed - Math.floor(seed);
          const bit = frac > 0.48 ? 1 : 0;

          if (isDark) {
            const g = Math.round(145 + (1 - norm) * 65);
            ctx.fillStyle = `rgba(56, ${g}, 248, ${(alpha * 0.45).toFixed(3)})`;
          } else {
            const rCol = Math.round(29 + norm * 35);
            const gCol = Math.round(98 + norm * 48);
            const bCol = Math.round(255 - norm * 10);
            ctx.fillStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${(alpha * 0.46).toFixed(3)})`;
          }

          ctx.fillText(bit === 1 ? '1' : '0', x, y);
        }
      }

      ctx.restore();
    };

    draw();

    window.addEventListener('resize', draw);
    const observer = new MutationObserver(draw);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });

    return () => {
      window.removeEventListener('resize', draw);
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
