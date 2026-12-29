const BACKGROUND_CODE_LINES = [
  'import { useMemo, useState } from "react";',
  'import { ProjectCardGrid, SectionContainer } from "./SectionLayout";',
  '',
  'const prompt = "Build a playable 3D arcade game in one single shot";',
  'export async function compileShowcase(source: string) {',
  '  const ast = await parseModules(source, { target: "esnext", jsx: "react-jsx" });',
  '  const graph = resolveDependencies(ast, { treeshake: true });',
  '  return bundle(graph, { minify: true, sourcemap: false });',
  '}',
  '',
  'export function ShowcaseEngine({ builds, sortMode }: ShowcaseProps) {',
  '  const [activeIndex, setActiveIndex] = useState(0);',
  '  const ranked = useMemo(() => {',
  '    return [...builds].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));',
  '  }, [builds, sortMode]);',
  '',
  '  return (',
  '    <SectionContainer withPaddingY>',
  '      <ProjectCardGrid projects={ranked.slice(0, 40)} />',
  '    </SectionContainer>',
  '  );',
  '}',
  '',
  'const palette = { navy: "#040D21", sky: "#7DD3FC", gold: "#F5C542" };',
  'function clamp(value: number, min: number, max: number) {',
  '  return Math.max(min, Math.min(max, value));',
  '}',
  'type BuildCategory = "Game" | "App" | "Dashboard";',
  'interface BuildRecord { id: string; title: string; category: BuildCategory; plays: number; }',
  '// ✓ Compiled cleanly — zero runtime errors',
];

export function DeveloperLaptopScene({ className = '' }: { className?: string }) {
  const repeated = [...BACKGROUND_CODE_LINES, ...BACKGROUND_CODE_LINES];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none select-none overflow-hidden opacity-10 ${className}`}
    >
      <div className="animate-code-bg-scroll w-full px-5 sm:px-8 font-mono text-[11.5px] sm:text-[12.5px] lg:text-[13px] leading-[1.85] text-[#E0F2FE] grid grid-cols-1 md:grid-cols-2 gap-x-10">
        {/* Column 1 */}
        <div className="space-y-0.5">
          {repeated.map((line, idx) => (
            <div key={`c1-${idx}`} className="flex items-start gap-3 whitespace-pre">
              <span className="w-6 text-right text-[#7DD3FC]/70 tabular-nums shrink-0">
                {String((idx % BACKGROUND_CODE_LINES.length) + 1).padStart(2, '0')}
              </span>
              <span className="truncate">{line || ' '}</span>
            </div>
          ))}
        </div>

        {/* Column 2 (offset for visual richness across wide banners) */}
        <div className="hidden md:block space-y-0.5">
          {repeated.map((line, idx) => {
            const shifted = (idx + 12) % BACKGROUND_CODE_LINES.length;
            return (
              <div key={`c2-${idx}`} className="flex items-start gap-3 whitespace-pre">
                <span className="w-6 text-right text-[#7DD3FC]/70 tabular-nums shrink-0">
                  {String(shifted + 1).padStart(2, '0')}
                </span>
                <span className="truncate">{BACKGROUND_CODE_LINES[shifted] || ' '}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Soft top & bottom edge fades so scrolling loops invisibly */}
      <div className="absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#040D21] to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-[#040914] to-transparent" />
    </div>
  );
}
