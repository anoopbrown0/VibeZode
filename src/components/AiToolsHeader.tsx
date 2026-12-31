import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Play,
  Search,
  X,
} from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import { ToolEmblem, resolveAiToolsFromModel } from './AiToolEmblem';
import { NightMountainBackdrop } from './NightMountainBackdrop';
import { RankMedalBadge } from './RankMedal';
import { SECTION_CONTAINER_CLASS } from './SectionLayout';

export { ToolEmblem, resolveAiToolsFromModel };

export interface AiToolDefinition {
  id: string;
  name: string;
  vendor: string;
  keywords: string[];
}

export const FEATURED_AI_TOOLS: AiToolDefinition[] = [
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    keywords: ['claude', 'sonnet', 'opus'],
  },
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'Google DeepMind',
    keywords: ['gemini', 'ai studio', 'google ai'],
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    vendor: 'OpenAI',
    keywords: ['chatgpt', 'gpt', 'openai', 'codex'],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    vendor: 'AI Editor',
    keywords: ['cursor'],
  },
];

interface AiToolsHeaderProps {
  projects: ShowcaseProject[];
  sectionMode?: 'Game' | 'App';
  selectedToolId: string | null;
  searchQuery: string;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
  aiIconMode?: 'brand' | 'white' | 'black';
  bannerText?: {
    headingLine1: string;
    headingLine2Prefix: string;
    headingAccentWord: string;
    subheading: string;
    fontSizeScale: number;
    fontWeight: '700' | '800' | '900';
    align: 'left' | 'center' | 'right';
    offsets: {
      heading: { x: number; y: number };
      subheading: { x: number; y: number };
      search: { x: number; y: number };
      aiTools: { x: number; y: number };
      stats: { x: number; y: number };
    };
  };
  searchConfig?: {
    widthPercent: number;
    heightPx: number;
    offsetX: number;
    offsetY: number;
  };
  accentColor?: string;
  maxWidthPx?: number;
  paddingXPx?: number;
  customizeMode?: boolean;
  onBannerOffsetChange?: (key: 'heading' | 'subheading' | 'search' | 'aiTools' | 'stats', offset: { x: number; y: number }) => void;
  onSearchChange: (value: string) => void;
  onSelectTool: (toolId: string | null) => void;
  onOpenProject: (project: ShowcaseProject) => void;
}

type BreakpointKey = 'mobile' | 'tablet' | 'desktop';

function getBreakpointKey(): BreakpointKey {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 768) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function AiToolsHeader({
  projects,
  sectionMode = 'Game',
  selectedToolId,
  searchQuery,
  searchInputRef,
  aiIconMode = 'brand',
  bannerText,
  searchConfig,
  accentColor,
  maxWidthPx,
  paddingXPx,
  customizeMode = false,
  onBannerOffsetChange,
  onSearchChange,
  onSelectTool,
  onOpenProject,
}: AiToolsHeaderProps) {
  const isAppsMode = sectionMode === 'App';
  const dragElRef = useRef<{
    key: 'heading' | 'subheading' | 'search' | 'aiTools' | 'stats';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const startElementDrag = (
    key: 'heading' | 'subheading' | 'search' | 'aiTools' | 'stats',
    e: React.PointerEvent<HTMLElement>
  ) => {
    if (!customizeMode || !onBannerOffsetChange) return;
    if ((e.target as HTMLElement).closest('input')) return;
    e.stopPropagation();
    const cur = bannerText?.offsets[key] ?? { x: 0, y: 0 };
    dragElRef.current = { key, startX: e.clientX, startY: e.clientY, origX: cur.x, origY: cur.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveElementDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (!customizeMode || !dragElRef.current || !onBannerOffsetChange) return;
    const { key, startX, startY, origX, origY } = dragElRef.current;
    onBannerOffsetChange(key, {
      x: Math.max(-240, Math.min(240, Math.round(origX + (e.clientX - startX)))),
      y: Math.max(-120, Math.min(120, Math.round(origY + (e.clientY - startY)))),
    });
  };

  const endElementDrag = () => {
    dragElRef.current = null;
  };
  const trendingDeck = useMemo(() => {
    const primary = projects.filter((p) =>
      isAppsMode
        ? (p.category === 'App' || p.category === 'Dashboard') && Boolean(p.imageUrl)
        : p.category === 'Game' && Boolean(p.imageUrl)
    );
    const pool =
      primary.length > 0
        ? primary
        : projects.filter((p) => Boolean(p.imageUrl));
    const sorted = [...pool].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));
    return sorted.slice(0, 6);
  }, [projects, isAppsMode]);

  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [sectionMode]);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);
  const [hoverShift, setHoverShift] = useState({ x: 0, y: 0 });
  const [breakpoint, setBreakpoint] = useState<BreakpointKey>(() => getBreakpointKey());
  const isDesktop = breakpoint !== 'mobile';

  const pointerStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const swapTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onResize = () => setBreakpoint(getBreakpointKey());
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const count = trendingDeck.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;
  const currentProject = trendingDeck[safeIndex] ?? null;

  const goToIndex = useCallback(
    (next: number) => {
      if (count <= 1) return;
      const wrapped = ((next % count) + count) % count;
      setIsSwapping(true);
      setActiveIndex(wrapped);
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
      swapTimerRef.current = window.setTimeout(() => {
        setIsSwapping(false);
        swapTimerRef.current = null;
      }, 280);
    },
    [count]
  );

  useEffect(() => {
    return () => {
      if (swapTimerRef.current !== null) {
        window.clearTimeout(swapTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (count <= 1 || isPaused || isDragging) return;
    if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const intervalId = window.setInterval(() => {
      if (document.hidden) return;
      goToIndex(safeIndex + 1);
    }, 4200);

    return () => window.clearInterval(intervalId);
  }, [count, isPaused, isDragging, safeIndex, goToIndex]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('a, button, form, input, [role="tablist"]')) return;
    pointerStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging || !pointerStartRef.current) return;
    const dx = e.clientX - pointerStartRef.current.x;
    const dy = e.clientY - pointerStartRef.current.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      pointerStartRef.current.moved = true;
    }
    setDragOffset({ x: dx, y: dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!isDragging) return;
    const dx = dragOffset.x;
    const wasTap = pointerStartRef.current && !pointerStartRef.current.moved;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });
    pointerStartRef.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (dx <= -55 && count > 1) {
      goToIndex(safeIndex + 1);
    } else if (dx >= 55 && count > 1) {
      goToIndex(safeIndex - 1);
    } else if (
      wasTap &&
      currentProject &&
      !(e.target as HTMLElement).closest('a, button, form, input, [role="tablist"]')
    ) {
      onOpenProject(currentProject);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    document.getElementById('wall')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      aria-labelledby="showcase-hero-heading"
      onPointerDown={breakpoint === 'mobile' ? handlePointerDown : undefined}
      onPointerMove={breakpoint === 'mobile' ? handlePointerMove : undefined}
      onPointerUp={breakpoint === 'mobile' ? handlePointerUp : undefined}
      onPointerCancel={breakpoint === 'mobile' ? handlePointerUp : undefined}
      style={breakpoint === 'mobile' ? { touchAction: 'pan-y' } : undefined}
      className="relative w-full overflow-hidden rounded-b-[26px] md:rounded-none md:overflow-visible md:overflow-x-clip bg-[#040B1D] md:bg-transparent pb-5 sm:pb-6 md:pb-5 lg:pb-6 shadow-[0_14px_34px_-16px_rgba(2,10,34,0.45)] md:shadow-none"
    >
      {/* Mobile-only Netflix-style auto-swiping full-bleed background cards */}
      {count > 0 && (
        <div
          aria-hidden="true"
          className="md:hidden pointer-events-none absolute inset-0 overflow-hidden bg-[#040B1D]"
        >
          {trendingDeck.map((item, idx) => {
            const active = idx === safeIndex;
            if (!item.imageUrl) return null;
            return (
              <img
                key={item.id}
                src={item.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                draggable={false}
                className={`absolute inset-0 w-full h-full object-cover object-center transition-all duration-700 ease-out will-change-[opacity,transform] ${
                  active ? 'opacity-100 scale-[1.03]' : 'opacity-0 scale-[1.08]'
                }`}
              />
            );
          })}
          {/* Top vignette so header blends cleanly */}
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#03091A]/80 via-[#03091A]/35 to-transparent" />
          {/* Full readability scrim behind heading, search bar & AI icons */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#03091A]/96 via-[#040D22]/68 to-[#040D22]/32" />
          {/* Subtle left/center radial darkening for crisp white text contrast */}
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_25%_45%,rgba(3,9,26,0.58)_0%,rgba(3,9,26,0.18)_62%,rgba(3,9,26,0.52)_100%)]" />
          {/* Bottom subtle glass rim */}
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        </div>
      )}

      {/* Tablet & Desktop full-bleed electric-blue animated graph backdrop (unchanged) */}
      <div className="hidden md:block pointer-events-none absolute inset-x-0 top-0 md:h-[348px] lg:h-[368px] overflow-visible">
        <NightMountainBackdrop />
      </div>

      {/* Main layout maximized horizontally */}
      <div
        style={{
          maxWidth: maxWidthPx !== undefined ? `${maxWidthPx}px` : undefined,
          paddingLeft: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
          paddingRight: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
        }}
        className={`relative z-10 ${SECTION_CONTAINER_CLASS} grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 lg:gap-8 items-start`}
      >
        {/* Left: Headline, pill search bar, AI tool strip */}
        <div
          className={`md:col-span-6 lg:col-span-6 pt-14 sm:pt-16 md:pt-12 lg:pt-14 pb-0.5 md:pb-4 flex flex-col justify-start ${
            bannerText?.align === 'center'
              ? 'items-center text-center'
              : bannerText?.align === 'right'
                ? 'items-end text-right'
                : 'items-start text-left'
          }`}
        >
          <div className="w-full max-w-[580px]">
            {/* Mobile-only compact Netflix trending eyebrow pill */}
            {currentProject && !searchQuery.trim() && (
              <button
                type="button"
                onClick={() => onOpenProject(currentProject)}
                className="md:hidden mb-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#040D21]/72 backdrop-blur-md border border-[#FBBF24]/45 text-[11px] font-semibold text-white/95 shadow-[0_4px_14px_-4px_rgba(251,191,36,0.28)] max-w-full"
              >
                <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] bg-clip-text text-transparent font-extrabold shrink-0">
                  #{safeIndex + 1} Trending{isAppsMode ? ' App' : ''}
                </span>
                <span aria-hidden="true" className="opacity-45 shrink-0">·</span>
                <span className="truncate max-w-[165px]">{currentProject.title}</span>
              </button>
            )}

            <div
              onPointerDown={(e) => startElementDrag('heading', e)}
              onPointerMove={moveElementDrag}
              onPointerUp={endElementDrag}
              style={{
                transform: bannerText?.offsets.heading
                  ? `translate3d(${bannerText.offsets.heading.x}px, ${bannerText.offsets.heading.y}px, 0)`
                  : undefined,
                fontSize: bannerText?.fontSizeScale ? `${bannerText.fontSizeScale}em` : undefined,
              }}
              className={customizeMode ? 'cursor-move rounded-xl ring-1 ring-dashed ring-[#7DD3FC]/70 p-1 -m-1' : ''}
            >
              <h1
                id="showcase-hero-heading"
                style={{ fontWeight: bannerText?.fontWeight ? Number(bannerText.fontWeight) : undefined }}
                className="font-display text-[1.95rem] sm:text-[2.45rem] md:text-[2.15rem] lg:text-[3.2rem] font-extrabold tracking-[-0.03em] md:tracking-[-0.035em] leading-[1.12] md:leading-[1.06] text-white drop-shadow-[0_2px_18px_rgba(2,6,20,0.72)] md:drop-shadow-none"
              >
                {bannerText?.headingLine1 || 'One great prompt'}
                <br />
                {bannerText?.headingLine2Prefix || 'can build'}{' '}
                <span
                  style={accentColor ? { color: accentColor } : undefined}
                  className="font-cursive font-bold text-[1.08em] md:text-[1.22em] leading-[1] md:leading-[0.9] tracking-normal text-[#7DD3FC] md:text-[#69C8FF] inline-block pr-1 md:pr-1.5"
                >
                  {bannerText?.headingAccentWord || 'anything'}
                </span>
                .
              </h1>
            </div>

            {bannerText?.subheading && (
              <p
                onPointerDown={(e) => startElementDrag('subheading', e)}
                onPointerMove={moveElementDrag}
                onPointerUp={endElementDrag}
                style={{
                  transform: `translate3d(${bannerText.offsets.subheading.x}px, ${bannerText.offsets.subheading.y}px, 0)`,
                }}
                className={`mt-2.5 text-[14px] sm:text-[15px] text-white/85 leading-relaxed ${
                  customizeMode ? 'cursor-move rounded-lg ring-1 ring-dashed ring-[#7DD3FC]/60 px-1.5 py-0.5' : ''
                }`}
              >
                {bannerText.subheading}
              </p>
            )}

            {/* Large crisp white pill search bar with dark circular arrow button */}
            <form
              onSubmit={handleSearchSubmit}
              onPointerDown={(e) => startElementDrag('search', e)}
              onPointerMove={moveElementDrag}
              onPointerUp={endElementDrag}
              style={{
                width: searchConfig?.widthPercent ? `${searchConfig.widthPercent}%` : undefined,
                height: searchConfig?.heightPx ? `${searchConfig.heightPx}px` : undefined,
                transform:
                  searchConfig || bannerText?.offsets.search
                    ? `translate3d(${(searchConfig?.offsetX ?? 0) + (bannerText?.offsets.search.x ?? 0)}px, ${(searchConfig?.offsetY ?? 0) + (bannerText?.offsets.search.y ?? 0)}px, 0)`
                    : undefined,
              }}
              className={`mt-4 sm:mt-5 md:mt-3.5 lg:mt-5 relative flex items-center w-full max-w-[540px] h-[48px] md:h-[48px] lg:h-[52px] rounded-full bg-white/95 md:bg-white backdrop-blur-md md:backdrop-blur-none shadow-[0_12px_34px_-10px_rgba(2,11,36,0.7)] pl-4 pr-1.5 ${
                customizeMode ? 'cursor-move ring-2 ring-dashed ring-[#7DD3FC]/80' : ''
              }`}
            >
              <Search className="w-4 h-4 md:w-4.5 md:h-4.5 text-[#334155] shrink-0" aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={isAppsMode ? 'Find a prompt, app or creator' : 'Find a prompt, game or creator'}
                aria-label={isAppsMode ? 'Find a prompt, app or creator' : 'Find a prompt, game or creator'}
                className="flex-1 min-w-0 bg-transparent px-2.5 md:px-3 text-[14px] md:text-[14.5px] font-medium text-[#0A0F1D] placeholder:text-[#475569] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="p-1.5 mr-1 text-[#64748B] hover:text-[#0A0F1D]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search prompts"
                className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-[#0A1020] hover:bg-[#17233D] text-white flex items-center justify-center shrink-0 transition-colors"
              >
                <ArrowRight className="w-4 h-4 md:w-4.5 md:h-4.5" />
              </button>
            </form>

            {/* Clean inline official AI tool row (tablet & desktop hero only; shown on white section on mobile) */}
            <div
              role="group"
              aria-label="Filter by AI tool"
              onPointerDown={(e) => startElementDrag('aiTools', e)}
              onPointerMove={moveElementDrag}
              onPointerUp={endElementDrag}
              style={{
                transform: bannerText?.offsets.aiTools
                  ? `translate3d(${bannerText.offsets.aiTools.x}px, ${bannerText.offsets.aiTools.y}px, 0)`
                  : undefined,
              }}
              className={`hidden md:flex relative z-10 mt-3.5 lg:mt-5 flex-wrap items-center gap-x-3 lg:gap-x-4 gap-y-2 ${
                customizeMode ? 'cursor-move rounded-xl ring-1 ring-dashed ring-[#7DD3FC]/70 px-2 py-1 -mx-2' : ''
              }`}
            >
              {FEATURED_AI_TOOLS.map((tool, idx) => {
                const active = selectedToolId === tool.id;
                return (
                  <div key={tool.id} className="inline-flex items-center gap-3.5 md:gap-3 lg:gap-4">
                    {idx > 0 && (
                      <span aria-hidden="true" className="hidden lg:block h-4 w-px bg-white/30" />
                    )}
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        const next = active ? null : tool.id;
                        onSelectTool(next);
                        if (next) {
                          document.getElementById('wall')?.scrollIntoView({ behavior: 'smooth' });
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 text-[12.5px] md:text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 drop-shadow-[0_1px_6px_rgba(2,6,20,0.75)] md:drop-shadow-none ${
                        active
                          ? 'text-[#7DD3FC] md:text-[#69C8FF] scale-[1.03]'
                          : 'text-white/95 md:text-white/90 hover:text-white'
                      }`}
                    >
                      <ToolEmblem id={tool.id} colorMode={aiIconMode} />
                      <span>{tool.name}</span>
                    </button>
                  </div>
                );
              })}

              {selectedToolId && (
                <button
                  type="button"
                  onClick={() => onSelectTool(null)}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#93C5FD] hover:text-white ml-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {/* Mobile-only Netflix slide indicator dots & play count */}
            {count > 1 && (
              <div className="md:hidden mt-4 flex items-center justify-between gap-3">
                <div
                  role="tablist"
                  aria-label={isAppsMode ? 'Featured trending apps' : 'Featured trending games'}
                  className="flex items-center gap-1.5"
                >
                  {trendingDeck.map((item, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        aria-label={`Show ${item.title}`}
                        onClick={() => goToIndex(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          active
                            ? 'w-6 bg-[#7DD3FC] shadow-[0_0_8px_rgba(125,211,252,0.75)]'
                            : 'w-1.5 bg-white/45 hover:bg-white/75'
                        }`}
                      />
                    );
                  })}
                </div>
                {currentProject && typeof currentProject.plays === 'number' && currentProject.plays > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenProject(currentProject)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/12 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-white/95 tabular-nums shrink-0"
                  >
                    <Play className="w-2.5 h-2.5 fill-white text-white" />
                    <span>{currentProject.plays.toLocaleString()}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Locked, auto-swapping, swipeable hero card deck (Tablet & Desktop only) */}
        {currentProject && (
          <div className="hidden md:flex md:col-span-6 lg:col-span-6 justify-end md:pt-7 lg:pt-8">
            <div className="relative z-20 w-full max-w-[330px] sm:max-w-[345px] md:max-w-[350px] lg:max-w-[560px] md:mr-4 lg:mr-0">
              {/* Inner float wrapper kept separate with 3D perspective on tablet */}
              <div
                style={
                  breakpoint === 'tablet'
                    ? { perspective: '1100px', transformStyle: 'preserve-3d' }
                    : undefined
                }
                className={`relative w-full ${
                  isDesktop && !isPaused && !isDragging
                    ? 'animate-hero-card-float'
                    : ''
                }`}
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => {
                  setIsPaused(false);
                  setHoverShift({ x: 0, y: 0 });
                }}
                onMouseMove={(e) => {
                  if (!isDesktop || isDragging) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
                  const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
                  setHoverShift({ x: nx, y: ny });
                }}
                onFocusCapture={() => setIsPaused(true)}
                onBlurCapture={() => setIsPaused(false)}
              >
                {/* Third card deep in 3D stack (tablet view only) */}
                {count > 2 && (
                  <div
                    aria-hidden="true"
                    style={{
                      transformOrigin: 'center right',
                      transform: 'translate3d(42px, 20px, -68px) scale(0.92) rotateY(-15deg) rotateZ(5.6deg)',
                      transition: 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), opacity 380ms ease',
                    }}
                    className="hidden md:block lg:hidden pointer-events-none absolute inset-0 rounded-[20px] md:rounded-2xl overflow-hidden bg-[#041028] border border-white/25 opacity-75 shadow-[0_26px_54px_-16px_rgba(2,11,36,0.75)]"
                  >
                    {trendingDeck[(safeIndex + 2) % count]?.imageUrl && (
                      <img
                        src={trendingDeck[(safeIndex + 2) % count].imageUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-full h-full object-cover opacity-70"
                      />
                    )}
                    <div className="absolute inset-0 bg-[#041028]/30" />
                  </div>
                )}

                {/* Second card: crisp 3D depth on tablet view only; subtle flat peek on mobile/desktop */}
                {count > 1 && (
                  <div
                    aria-hidden="true"
                    style={{
                      transformOrigin: breakpoint === 'tablet' ? 'center right' : 'center center',
                      transform:
                        breakpoint === 'tablet'
                          ? 'translate3d(24px, 12px, -30px) scale(0.96) rotateY(-11deg) rotateZ(3.2deg)'
                          : isDesktop
                            ? 'translate3d(10px, 8px, 0) scale(0.985) rotate(1.6deg)'
                            : isDragging
                              ? `translate3d(${10 + Math.min(Math.max(dragOffset.x * 0.08, -8), 8)}px, 6px, 0) rotate(${1.5 - dragOffset.x * 0.01}deg)`
                              : 'translate3d(8px, 6px, 0) rotate(2deg)',
                      transition: isDragging
                        ? 'none'
                        : 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 350ms ease',
                    }}
                    className={`pointer-events-none absolute inset-0 rounded-[20px] md:rounded-2xl overflow-hidden bg-[#061530] ${
                      breakpoint === 'tablet'
                        ? 'border border-white/35 opacity-95 shadow-[0_26px_52px_-12px_rgba(2,11,36,0.78),0_0_0_1px_rgba(105,200,255,0.18)]'
                        : 'border border-white/15 opacity-75 shadow-[0_18px_36px_-14px_rgba(2,11,36,0.65)]'
                    }`}
                  >
                    {trendingDeck[(safeIndex + 1) % count]?.imageUrl && (
                      <img
                        src={trendingDeck[(safeIndex + 1) % count].imageUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className={`w-full h-full object-cover ${
                          breakpoint === 'tablet' ? 'opacity-90' : 'opacity-65'
                        }`}
                      />
                    )}
                    <div
                      className={`absolute inset-0 ${
                        breakpoint === 'tablet'
                          ? 'bg-gradient-to-br from-[#061530]/15 via-transparent to-[#020B24]/48'
                          : 'bg-[#061530]/35'
                      }`}
                    />
                  </div>
                )}

                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{
                    transform:
                      breakpoint === 'tablet'
                        ? isDragging
                          ? `translate3d(${dragOffset.x}px, ${dragOffset.y * 0.14}px, 14px) rotate(${dragOffset.x * 0.02}deg)`
                          : 'translate3d(0, 0, 14px) rotateZ(-0.6deg)'
                        : isDesktop
                          ? isDragging
                            ? `translate3d(${dragOffset.x}px, ${dragOffset.y * 0.14}px, 0) rotate(${dragOffset.x * 0.018}deg)`
                            : `translate3d(${hoverShift.x * 4}px, ${hoverShift.y * 3}px, 0) perspective(1000px) rotateY(${hoverShift.x * 2}deg) rotateX(${-hoverShift.y * 1.6}deg)`
                          : isDragging
                            ? `translate3d(${dragOffset.x}px, ${dragOffset.y * 0.16}px, 0) rotate(${-2 + dragOffset.x * 0.035}deg)`
                            : 'rotate(-2deg)',
                    transition: isDragging
                      ? 'none'
                      : 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1)',
                    touchAction: 'pan-y',
                  }}
                  className={`relative z-10 w-full rounded-[20px] md:rounded-2xl overflow-hidden bg-[#040D21] border border-white/24 md:border-white/28 lg:border-white/24 shadow-[0_26px_54px_-14px_rgba(2,11,36,0.74),0_4px_16px_rgba(2,11,36,0.3)] aspect-[16/10] md:aspect-auto md:h-[260px] lg:h-[340px] select-none will-change-transform ${
                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                >
                  {/* Complete full-bleed banner image */}
                  <div className="relative w-full h-full overflow-hidden bg-[#040D21]">
                    {currentProject.imageUrl && (
                      <img
                        key={currentProject.id}
                        src={currentProject.imageUrl}
                        alt={currentProject.imageAlt ?? currentProject.title}
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className={`w-full h-full object-cover transition-all duration-300 ${
                          isSwapping ? 'opacity-80 scale-[1.015]' : 'opacity-100 scale-100'
                        }`}
                      />
                    )}

                    {/* Award / Ranking Badge on top-left */}
                    <div className="absolute top-3 left-3 z-20 pointer-events-none">
                      {safeIndex < 3 ? (
                        <RankMedalBadge rank={safeIndex + 1} size="pill" />
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 h-8 rounded-full bg-[#040D21]/82 backdrop-blur-md border border-[#60B4FF]/40 text-white text-[12.5px] font-extrabold tabular-nums shadow-md">
                          <span>#{safeIndex + 1}</span>
                          <span className="text-[10.5px] font-bold uppercase tracking-wide text-[#93C5FD]">
                            Trending
                          </span>
                        </span>
                      )}
                    </div>

                    {/* Bottom trending strip & clickable swap dots */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#040D21]/90 via-[#040D21]/45 to-transparent"
                    />
                    <div className="absolute bottom-3 inset-x-3 sm:inset-x-3.5 z-10 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#040D21]/72 backdrop-blur-md border border-white/15 text-[11px] sm:text-[11.5px] font-medium text-white/90 whitespace-nowrap">
                        <span className="text-[#69C8FF] font-semibold">
                          #{safeIndex + 1} Trending{isAppsMode ? ' App' : ''}
                        </span>
                        <span aria-hidden="true" className="hidden lg:inline opacity-50">·</span>
                        <span className="hidden lg:inline truncate">{currentProject.genre ?? currentProject.category}</span>
                        {typeof currentProject.plays === 'number' && currentProject.plays > 0 && (
                          <>
                            <span aria-hidden="true" className="opacity-50">·</span>
                            <span className="inline-flex items-center gap-1 font-semibold text-white tabular-nums shrink-0">
                              <Play className="w-2.5 h-2.5 fill-white text-white" />
                              {currentProject.plays.toLocaleString()}
                            </span>
                          </>
                        )}
                      </span>

                      {count > 1 && (
                        <div
                          role="tablist"
                          aria-label={isAppsMode ? 'Featured trending apps' : 'Featured trending games'}
                          className="flex items-center gap-1.5 shrink-0"
                        >
                          {trendingDeck.map((item, idx) => {
                            const active = idx === safeIndex;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                aria-label={`Show ${item.title}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  goToIndex(idx);
                                }}
                                className={`h-1.5 rounded-full transition-all duration-300 ${
                                  active
                                    ? 'w-5 bg-[#69C8FF]'
                                    : 'w-1.5 bg-white/50 hover:bg-white/80'
                                }`}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
