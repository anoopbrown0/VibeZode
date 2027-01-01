import { useEffect, useMemo, useRef } from 'react';
import { X } from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import { SectionContainer } from './SectionLayout';
import bgMultiplayer from '../assets/images/catbg_pop_multiplayer_1798819776442.jpg';
import bgKids from '../assets/images/catbg_kids_dark_1798821000608.jpg';
import bgSuperhero from '../assets/images/catbg_superhero_1798816944828.jpg';
import bgAaa from '../assets/images/catbg_gta5_aaa_1798820581715.jpg';
import bgIndian from '../assets/images/catbg_pop_indian_1798819776652.jpg';
import bgClassic from '../assets/images/catbg_classic_dark.jpg';

export type TrendingCategoryKey =
  | 'Multiplayer'
  | 'Kids'
  | 'Superhero'
  | 'AAA'
  | 'Indian Games'
  | 'Classic Games';

export interface TrendingCategoryItem {
  key: TrendingCategoryKey;
  label: string;
  bgImage: string;
  accentGlow: string;
  ringActive: string;
}

export const TRENDING_CATEGORIES: readonly TrendingCategoryItem[] = [
  {
    key: 'Multiplayer',
    label: 'Multiplayer',
    bgImage: bgMultiplayer,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(59,130,246,0.52)]',
    ringActive: 'ring-[#3B82F6] shadow-[0_14px_32px_-10px_rgba(59,130,246,0.68)]',
  },
  {
    key: 'Kids',
    label: 'Kids',
    bgImage: bgKids,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(56,189,248,0.52)]',
    ringActive: 'ring-[#38BDF8] shadow-[0_14px_32px_-10px_rgba(56,189,248,0.65)]',
  },
  {
    key: 'Superhero',
    label: 'Superhero',
    bgImage: bgSuperhero,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(239,68,68,0.48)]',
    ringActive: 'ring-[#EF4444] shadow-[0_14px_32px_-10px_rgba(239,68,68,0.62)]',
  },
  {
    key: 'AAA',
    label: 'AAA',
    bgImage: bgAaa,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(16,185,129,0.52)]',
    ringActive: 'ring-[#10B981] shadow-[0_14px_32px_-10px_rgba(16,185,129,0.68)]',
  },
  {
    key: 'Indian Games',
    label: 'Indian Games',
    bgImage: bgIndian,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(249,115,22,0.5)]',
    ringActive: 'ring-[#F97316] shadow-[0_14px_32px_-10px_rgba(249,115,22,0.62)]',
  },
  {
    key: 'Classic Games',
    label: 'Classic Games',
    bgImage: bgClassic,
    accentGlow: 'group-hover:shadow-[0_14px_30px_-10px_rgba(245,158,11,0.45)]',
    ringActive: 'ring-[#F59E0B] shadow-[0_14px_32px_-10px_rgba(245,158,11,0.6)]',
  },
] as const;

const MULTIPLAYER_RE =
  /\b(multiplayer|co-?op|pvp|online|arena|versus|2p|battle royale|duel|squad|brawl|ludo|carrom|pool|chess|checkers)\b/i;
const KIDS_RE =
  /\b(kid|kids|family|child|cartoon|cute|pet|candy|color|toy|puzzle|platform|runner|casual|arcade|match|animal|farm|bubble|mario|ludo|snake|tetris|pac-?man)\b/i;
const SUPERHERO_RE =
  /\b(superhero|marvel|spider|iron ?man|avengers|hulk|thor|wolverine|venom|deadpool|captain america|panther|doctor strange|shield|repulsor|hero)\b/i;
const AAA_RE =
  /\b(aaa|3d|three\.?js|webgl|open[- ]?world|rpg|fps|cinematic|unreal|combat|shooter|flight|skyline|souls|action|war|mech|space)\b/i;
const INDIAN_RE =
  /\b(indian|india|desi|bharat|cricket|ipl|carrom|ludo|kabaddi|gully|chai|auto|tuk[- ]?tuk|rickshaw|mumbai|delhi|jaipur|bollywood|diwali|holi|satta|teen ?patti|kites?|patang|rangoli|samosa|dosa)\b/i;
const CLASSIC_RE =
  /\b(classic|retro|mario|ludo|carrom|pool|billiards|chess|checkers|snake|tetris|pac-?man|solitaire|minesweeper|tic ?tac ?toe|connect ?4|board|pong|breakout)\b/i;

export function matchesTrendingCategory(
  project: ShowcaseProject,
  key: TrendingCategoryKey
): boolean {
  if (project.category !== 'Game') return false;
  const g = (project.genre ?? '').trim().toLowerCase();
  // Exact category match assigned from Edit Details takes immediate priority
  if (g === key.toLowerCase()) return true;

  const primaryText = `${project.genre ?? ''} ${project.title} ${project.summary} ${(project.tags ?? []).join(' ')}`;

  switch (key) {
    case 'Multiplayer':
      return Boolean(project.multiplayer) || MULTIPLAYER_RE.test(primaryText);
    case 'Kids':
      return KIDS_RE.test(primaryText);
    case 'Superhero':
      return (
        g === 'marvel' ||
        project.id.toLowerCase().includes('marvel') ||
        (project.tags ?? []).some((t) => /^(superhero|marvel)$/i.test(t)) ||
        SUPERHERO_RE.test(primaryText)
      );
    case 'AAA':
      return (
        Boolean(project.highGraphics) ||
        (project.plays ?? 0) >= 8000 ||
        AAA_RE.test(`${primaryText} ${project.model ?? ''} ${project.description}`)
      );
    case 'Indian Games':
      return (
        project.id.toLowerCase().includes('indian') ||
        (project.tags ?? []).some((t) => /indian/i.test(t)) ||
        INDIAN_RE.test(primaryText)
      );
    case 'Classic Games':
      return (
        g === 'classic' ||
        project.id.toLowerCase().includes('classic') ||
        (project.tags ?? []).some((t) => /^(classic|retro|board)$/i.test(t)) ||
        CLASSIC_RE.test(primaryText)
      );
  }
}

interface TrendingCategorySectionProps {
  projects: ShowcaseProject[];
  activeCategory: TrendingCategoryKey | null;
  maxWidthPx?: number;
  paddingXPx?: number;
  onSelectCategory: (category: TrendingCategoryKey | null) => void;
  tone?: 'auto' | 'dark';
  heading?: string;
  compact?: boolean;
}

export function TrendingCategorySection({
  projects,
  activeCategory,
  maxWidthPx,
  paddingXPx,
  onSelectCategory,
  tone = 'auto',
  heading = 'Trending Category',
  compact = false,
}: TrendingCategorySectionProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const pauseUntilRef = useRef<number>(0);
  const isDarkTone = tone === 'dark';

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    let lastTime = 0;
    let direction: 1 | -1 = 1;
    let virtualScroll = el.scrollLeft;
    let pauseEnd = 0;
    const speedPxPerSec = 26;

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (!lastTime) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 6) return;

      if (now < pauseUntilRef.current || now < pauseEnd) {
        virtualScroll = el.scrollLeft;
        return;
      }

      virtualScroll += direction * speedPxPerSec * dt;
      if (virtualScroll >= maxScroll) {
        virtualScroll = maxScroll;
        direction = -1;
        pauseEnd = now + 1200;
      } else if (virtualScroll <= 0) {
        virtualScroll = 0;
        direction = 1;
        pauseEnd = now + 1200;
      }
      el.scrollLeft = virtualScroll;
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const pauseAutoScroll = (ms = 2600) => {
    pauseUntilRef.current = performance.now() + ms;
  };

  const counts = useMemo(() => {
    const map: Record<TrendingCategoryKey, number> = {
      Multiplayer: 0,
      Kids: 0,
      Superhero: 0,
      AAA: 0,
      'Indian Games': 0,
      'Classic Games': 0,
    };
    for (const p of projects) {
      if (p.category !== 'Game') continue;
      for (const cat of TRENDING_CATEGORIES) {
        if (matchesTrendingCategory(p, cat.key)) {
          map[cat.key] += 1;
        }
      }
    }
    return map;
  }, [projects]);

  const innerContent = (
    <>
      <div
        className={`flex items-center gap-3 mb-1.5 md:mb-2 lg:mb-4 ${
          compact ? 'justify-center' : 'justify-between'
        }`}
      >
        <h2
          id="trending-category-heading"
          className={`font-display font-extrabold tracking-[-0.03em] ${
            compact
              ? 'text-[14px] sm:text-[15px] uppercase tracking-[0.12em] font-semibold text-white/60'
              : isDarkTone
                ? 'text-[21px] sm:text-[26px] text-white'
                : 'text-[21px] sm:text-[26px] text-[#0A0F1D] dark:text-white'
          }`}
        >
          {heading}
        </h2>

        {activeCategory && !compact && (
          <button
            type="button"
            onClick={() => onSelectCategory(null)}
            className={`inline-flex items-center gap-1 text-[12.5px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isDarkTone
                ? 'text-white/65 hover:text-white'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0A0F1D] dark:hover:text-white'
            }`}
          >
            <X className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {/* Crisp 3D category icons over softly blurred game backgrounds */}
      <div
        ref={scrollRef}
        onTouchStart={() => pauseAutoScroll(4000)}
        onTouchMove={() => pauseAutoScroll(4000)}
        onTouchEnd={() => pauseAutoScroll(2600)}
        onPointerEnter={() => pauseAutoScroll(12000)}
        onPointerLeave={() => pauseAutoScroll(1000)}
        onFocusCapture={() => pauseAutoScroll(12000)}
        className={`flex items-start gap-3 sm:gap-6 lg:gap-7 xl:gap-9 overflow-x-auto no-scrollbar py-2.5 sm:py-3.5 md:py-1.5 lg:py-3.5 px-1 -mx-1 lg:overflow-visible lg:px-0 lg:mx-0 ${
          compact ? 'justify-start sm:justify-center' : ''
        }`}
      >
        {TRENDING_CATEGORIES.map((category, idx) => {
          const isActive = activeCategory === category.key;
          const count = counts[category.key];

          return (
            <button
              key={category.key}
              type="button"
              onClick={() => onSelectCategory(isActive ? null : category.key)}
              aria-pressed={isActive}
              className={`group flex flex-col items-center text-center gap-2 sm:gap-3 shrink-0 w-[86px] sm:w-[122px] lg:w-[130px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-2xl py-1.5 px-1 transition-opacity duration-200 cursor-pointer ${
                activeCategory && !isActive ? 'opacity-55 hover:opacity-100' : 'opacity-100'
              }`}
            >
              <span
                className={`block p-[3px] rounded-full transition-all duration-300 ease-out ${
                  isActive
                    ? `ring-[2.5px] ${category.ringActive} scale-105`
                    : `ring-[1.5px] ${
                        isDarkTone
                          ? 'ring-white/20 group-hover:ring-white/50'
                          : 'ring-[#E2E8F0] dark:ring-white/15 group-hover:ring-[#94A3B8] dark:group-hover:ring-white/40'
                      } ${category.accentGlow} group-hover:scale-105`
                }`}
              >
                <span className="relative block w-[76px] h-[76px] sm:w-[108px] sm:h-[108px] lg:w-[116px] lg:h-[116px] rounded-full overflow-hidden bg-[#060D1E] shadow-[0_10px_24px_-10px_rgba(2,6,23,0.45)]">
                  <img
                    src={category.bgImage}
                    alt={`${category.label} games`}
                    width={116}
                    height={116}
                    loading="eager"
                    decoding="async"
                    className="w-full h-full object-cover scale-[1.01] transition-transform duration-500 ease-out group-hover:scale-[1.09]"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-white/20"
                  />
                </span>
              </span>

              <span className="block w-full min-w-0">
                <span
                  className={`block text-[13px] sm:text-[14px] font-bold tracking-[-0.015em] leading-snug break-words ${
                    isDarkTone ? 'text-white' : 'text-[#0A0F1D] dark:text-white'
                  }`}
                >
                  {category.label}
                </span>
                <span
                  className={`block text-[11.5px] sm:text-[12px] truncate mt-0.5 tabular-nums ${
                    isDarkTone ? 'text-white/55' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {count} {count === 1 ? 'game' : 'games'}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </>
  );

  if (compact) {
    return (
      <section aria-labelledby="trending-category-heading" className="w-full">
        {innerContent}
      </section>
    );
  }

  return (
    <SectionContainer
      id="trending-category"
      as="section"
      ariaLabelledBy="trending-category-heading"
      style={{
        maxWidth: maxWidthPx !== undefined ? `${maxWidthPx}px` : undefined,
        paddingLeft: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
        paddingRight: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
      }}
      className="relative z-10 scroll-mt-16 py-4 md:pt-16 md:pb-2 lg:py-6"
    >
      {innerContent}
    </SectionContainer>
  );
}
