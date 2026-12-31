import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ExternalLink,
  Gamepad2,
  LayoutGrid,
  Monitor,
  Play,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { ProjectCategory, ShowcaseProject } from '../data/projects';
import type { RankingSlot } from '../lib/admin';
import type { CardLayoutMode } from '../lib/designConfig';
import { FEATURED_AI_TOOLS, ToolEmblem, resolveAiToolsFromModel } from './AiToolsHeader';
import { getAiToolBadgeStyle } from './AiToolEmblem';
import { useSmartObjectPosition } from '../lib/imageFocus';
import { DeveloperLaptopScene } from './DeveloperLaptopScene';
import { MagneticSparkStat } from './MagneticSparkStat';
import { formatCompactCount, ProjectCard } from './ProjectCard';
import {
  SECTION_HEADING_CLASS,
  SectionContainer,
} from './SectionLayout';

interface ShowcaseSectionProps {
  projects: ShowcaseProject[];
  featuredIds?: string[];
  savedIds: string[];
  likedIds?: string[];
  currentUserUid?: string | null;
  aiIconMode?: 'brand' | 'white' | 'black';
  isSiteOwner?: boolean;
  cardScale?: number;
  cardLayout?: CardLayoutMode;
  cardDarkOverlay?: boolean;
  containerStyle?: CSSProperties;
  gridStyle?: CSSProperties;
  onToggleSave: (id: string) => void;
  onToggleLike?: (id: string) => void;
  onOpenProject: (project: ShowcaseProject) => void;
  onUpdateImage?: (id: string, dataUrl: string | null) => Promise<void>;
  getAdminRank?: (project: ShowcaseProject) => RankingSlot | null;
  onAdminSetRank?: (slot: RankingSlot, projectId: string) => void;
  onAdminEdit?: (project: ShowcaseProject) => void;
  onAdminDelete?: (project: ShowcaseProject) => void;
}

type ShowcaseCategory = 'All' | ProjectCategory;

const INITIAL_SHOWCASE_COUNT = 20;

export function ShowcaseSection({
  projects,
  featuredIds = [],
  savedIds,
  likedIds = [],
  currentUserUid,
  aiIconMode = 'brand',
  isSiteOwner = false,
  cardScale = 1,
  cardLayout = 'standard',
  cardDarkOverlay = false,
  containerStyle,
  gridStyle,
  onToggleSave,
  onToggleLike,
  onOpenProject,
  onUpdateImage,
  getAdminRank,
  onAdminSetRank,
  onAdminEdit,
  onAdminDelete,
}: ShowcaseSectionProps) {
  const [category, setCategory] = useState<ShowcaseCategory>('All');
  const [genreFilter, setGenreFilter] = useState<string | null>(null);
  const [collectionFilter, setCollectionFilter] = useState<'multiplayer' | 'highGraphics' | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [toolFilter, setToolFilter] = useState<string | null>(null);
  const [sortMode, setSortMode] = useState<'featured' | 'plays' | 'title'>('featured');
  const [visibleCount, setVisibleCount] = useState(INITIAL_SHOWCASE_COUNT);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [activeAppIndex, setActiveAppIndex] = useState(0);
  const [isAppsPaused, setIsAppsPaused] = useState(false);

  const bannerRef = useRef<HTMLDivElement | null>(null);
  const gridTopRef = useRef<HTMLDivElement | null>(null);

  const latestGames = useMemo(() => {
    const parseDate = (val: string) => {
      const ts = Date.parse(val);
      return Number.isNaN(ts) ? 0 : ts;
    };
    return projects
      .filter((p) => p.category === 'Game' && Boolean(p.imageUrl))
      .sort(
        (a, b) =>
          parseDate(b.released) - parseDate(a.released) ||
          (b.year ?? 0) - (a.year ?? 0) ||
          (b.plays ?? 0) - (a.plays ?? 0)
      )
      .slice(0, 40);
  }, [projects]);

  const spotlightItems = useMemo(() => {
    const parseDate = (val: string) => {
      const ts = Date.parse(val);
      return Number.isNaN(ts) ? 0 : ts;
    };
    const sortByRecency = (a: ShowcaseProject, b: ShowcaseProject) =>
      parseDate(b.released) - parseDate(a.released) ||
      (b.year ?? 0) - (a.year ?? 0) ||
      (b.plays ?? 0) - (a.plays ?? 0);

    const games = projects
      .filter((p) => p.category === 'Game' && Boolean(p.imageUrl))
      .sort(sortByRecency);
    const apps = projects
      .filter((p) => (p.category === 'App' || p.category === 'Dashboard') && Boolean(p.imageUrl))
      .sort(sortByRecency);

    const byId = new Map(projects.filter((p) => Boolean(p.imageUrl)).map((p) => [p.id, p]));
    const picked: ShowcaseProject[] = [];
    const seen = new Set<string>();
    const addUnique = (item?: ShowcaseProject) => {
      if (!item || seen.has(item.id) || picked.length >= 6) return;
      picked.push(item);
      seen.add(item.id);
    };

    for (const id of featuredIds) {
      addUnique(byId.get(id));
    }

    const maxLen = Math.max(apps.length, games.length);
    for (let i = 0; i < maxLen && picked.length < 6; i++) {
      addUnique(apps[i]);
      addUnique(games[i]);
    }
    return picked;
  }, [projects, featuredIds]);

  useEffect(() => {
    if (spotlightItems.length === 0) return;
    setActiveAppIndex((prev) => prev % spotlightItems.length);
  }, [spotlightItems.length]);

  useEffect(() => {
    if (spotlightItems.length <= 1 || isAppsPaused) return;
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveAppIndex((prev) => (prev + 1) % spotlightItems.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [spotlightItems.length, isAppsPaused]);

  const activeSpotlight = spotlightItems[activeAppIndex] ?? spotlightItems[0] ?? null;
  const activeSpotlightPosition = useSmartObjectPosition(activeSpotlight?.imageUrl);
  const activeSpotlightTools = useMemo(
    () => resolveAiToolsFromModel(activeSpotlight?.model),
    [activeSpotlight?.model]
  );
  const activeSpotlightHighlights = useMemo(
    () => (activeSpotlight?.highlights ?? []).filter((item) => !/^built with\b/i.test(item.trim())),
    [activeSpotlight?.highlights]
  );

  const totalPlays = useMemo(
    () => projects.reduce((sum, p) => sum + (p.plays ?? 0), 0),
    [projects]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ShowcaseCategory, number> = {
      All: projects.length,
      Game: 0,
      App: 0,
      Dashboard: 0,
    };
    for (const p of projects) {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    }
    return counts;
  }, [projects]);

  const genreOptions = useMemo(() => {
    const scope = category === 'All' ? projects : projects.filter((p) => p.category === category);
    const counts = new Map<string, number>();
    for (const p of scope) {
      const g = p.genre?.trim();
      if (!g) continue;
      counts.set(g, (counts.get(g) ?? 0) + 1);
    }
    const isPlayable = (p: ShowcaseProject) =>
      Boolean(p.websiteUrl?.trim()) || Boolean(p.demoKey);
    const entries = Array.from(counts.entries()).map(([name, count]): [string, number] => {
      if (name === 'Marvel') {
        const allMarvel = scope.filter((p) => (p.genre?.trim() ?? '') === 'Marvel');
        const playable = allMarvel.filter(isPlayable).length;
        const upcoming = Math.min(2, allMarvel.filter((p) => !isPlayable(p)).length);
        return [name, playable + upcoming];
      }
      return [name, count];
    });
    return entries
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 14)
      .map(([name, count]) => ({ name, count }));
  }, [projects, category]);

  const collectionCounts = useMemo(() => {
    let multiplayer = 0;
    let highGraphics = 0;
    for (const p of projects) {
      if (p.multiplayer) multiplayer += 1;
      if (p.highGraphics) highGraphics += 1;
    }
    return { multiplayer, highGraphics };
  }, [projects]);

  const toolCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tool of FEATURED_AI_TOOLS) {
      map[tool.id] = projects.filter((p) => {
        const hay = `${p.title} ${p.description} ${p.prompt} ${p.model ?? ''} ${p.genre ?? ''} ${p.category}`.toLowerCase();
        return tool.keywords.some((kw) => hay.includes(kw));
      }).length;
    }
    return map;
  }, [projects]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filtered = useMemo(() => {
    let list = projects.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (genreFilter && (p.genre?.trim() ?? '') !== genreFilter) return false;
      if (collectionFilter === 'multiplayer' && !p.multiplayer) return false;
      if (collectionFilter === 'highGraphics' && !p.highGraphics) return false;
      if (toolFilter) {
        const def = FEATURED_AI_TOOLS.find((t) => t.id === toolFilter);
        if (def) {
          const hay = `${p.title} ${p.description} ${p.prompt} ${p.model ?? ''} ${p.genre ?? ''} ${p.category}`.toLowerCase();
          if (!def.keywords.some((kw) => hay.includes(kw))) return false;
        }
      }
      if (normalizedQuery) {
        const hay = `${p.title} ${p.author} ${p.description} ${p.genre ?? ''} ${p.category} ${p.model ?? ''} ${(p.tags ?? []).join(' ')}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (sortMode === 'plays') {
      list = [...list].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title));
    } else if (sortMode === 'title') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else {
      const parseDate = (val: string) => {
        const ts = Date.parse(val);
        return Number.isNaN(ts) ? 0 : ts;
      };
      list = [...list].sort(
        (a, b) =>
          (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0) ||
          parseDate(b.released) - parseDate(a.released) ||
          (b.year ?? 0) - (a.year ?? 0) ||
          (b.plays ?? 0) - (a.plays ?? 0)
      );
      if (
        category === 'All' &&
        !genreFilter &&
        !collectionFilter &&
        !toolFilter &&
        !normalizedQuery
      ) {
        const apps = list.filter((p) => p.category === 'App' || p.category === 'Dashboard');
        const games = list.filter((p) => p.category === 'Game');
        const mixed: ShowcaseProject[] = [];
        const seen = new Set<string>();
        const pushUnique = (item?: ShowcaseProject) => {
          if (!item || seen.has(item.id)) return;
          mixed.push(item);
          seen.add(item.id);
        };
        const byId = new Map(list.map((p) => [p.id, p]));
        for (const id of featuredIds) {
          pushUnique(byId.get(id));
        }
        const maxLen = Math.max(apps.length, games.length);
        for (let i = 0; i < maxLen; i++) {
          pushUnique(apps[i]);
          pushUnique(games[i]);
        }
        list = mixed;
      } else if (featuredIds.length > 0) {
        const byId = new Map(list.map((p) => [p.id, p]));
        const pinned: ShowcaseProject[] = [];
        const seen = new Set<string>();
        for (const id of featuredIds) {
          const hit = byId.get(id);
          if (hit && !seen.has(hit.id)) {
            pinned.push(hit);
            seen.add(hit.id);
          }
        }
        if (pinned.length > 0) {
          list = [...pinned, ...list.filter((p) => !seen.has(p.id))];
        }
      }
    }
    if (genreFilter === 'Marvel') {
      const isPlayable = (p: ShowcaseProject) =>
        Boolean(p.websiteUrl?.trim()) || Boolean(p.demoKey);
      const playable = list.filter(isPlayable);
      const upcoming = list.filter((p) => !isPlayable(p)).slice(0, 2);
      return [...playable, ...upcoming];
    }
    return list;
  }, [projects, category, genreFilter, collectionFilter, toolFilter, normalizedQuery, sortMode, featuredIds]);

  const hasActiveFilters = Boolean(
    category !== 'All' || genreFilter || collectionFilter || toolFilter || normalizedQuery
  );

  const resetFilters = () => {
    setCategory('All');
    setGenreFilter(null);
    setCollectionFilter(null);
    setToolFilter(null);
    setSearchQuery('');
    setVisibleCount(INITIAL_SHOWCASE_COUNT);
  };

  const activeCategoryLabel = genreFilter
    ? genreFilter
    : collectionFilter === 'multiplayer'
      ? 'Multiplayer'
      : collectionFilter === 'highGraphics'
        ? 'High Graphics'
        : category === 'App'
          ? 'Apps'
          : category === 'Game'
            ? 'Games'
            : category === 'Dashboard'
              ? 'Dashboards'
              : 'All work';

  const visibleItems = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleCount);

  return (
    <SectionContainer
      id="showcase"
      as="section"
      ariaLabelledBy="showcase-section-heading"
      withPaddingY
      style={containerStyle}
      className="scroll-mt-16"
    >
      {/* Dark-themed Showcase hero banner with slow-scrolling 10% opacity code background */}
      <div
        ref={bannerRef}
        className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-white/[0.12] bg-gradient-to-br from-[#040D21] via-[#071636] to-[#040914] shadow-[0_22px_52px_-22px_rgba(2,8,24,0.85)] mb-4 md:mb-6"
      >
        <DeveloperLaptopScene className="absolute inset-0 z-0" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_52%_75%_at_72%_48%,rgba(56,189,248,0.16),transparent_68%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7DD3FC]/55 to-transparent"
        />

        <div className="relative z-10 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_auto] items-center gap-5 lg:gap-8 px-4 sm:px-7 lg:px-9 py-6 sm:py-8 lg:py-9">
          {/* Left: Heading & AI tool filter strip */}
          <div className="space-y-3 sm:space-y-3.5 min-w-0">
            <h1
              id="showcase-section-heading"
              className="font-display text-[2.05rem] sm:text-[2.5rem] lg:text-[2.75rem] font-extrabold tracking-[-0.035em] leading-[1.05] text-white"
            >
              <span className="block sm:inline">Built from a</span>{' '}
              <span className="block sm:inline">
                single{' '}
                <span className="font-cursive font-bold text-[1.16em] text-[#7DD3FC]">
                  prompt
                </span>
              </span>
            </h1>

            {/* Trending AI Tools directly at top with official brand logos — all 4 fit completely on mobile */}
            <div className="space-y-1.5 pt-0.5">
              <div
                role="group"
                aria-label="Filter showcase by AI tool"
                className="grid grid-cols-4 gap-1 min-[390px]:gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-1.5 w-full"
              >
                {FEATURED_AI_TOOLS.map((tool) => {
                  const active = toolFilter === tool.id;
                  const brandBadgeClass = getAiToolBadgeStyle(tool.id, active);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setToolFilter((prev) => (prev === tool.id ? null : tool.id));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`inline-flex items-center justify-center gap-[3px] min-[390px]:gap-1 sm:gap-1.5 px-1 min-[390px]:px-1.5 sm:px-2.5 py-1.5 rounded-full text-[10px] min-[390px]:text-[11px] sm:text-[13px] font-semibold border transition-all whitespace-nowrap min-w-0 sm:shrink-0 backdrop-blur-md ${
                        active
                          ? brandBadgeClass
                          : 'bg-white/[0.1] text-[#E2E8F0] border-white/[0.2] hover:bg-white/[0.18] hover:border-white/35'
                      }`}
                    >
                      <span
                        className={`inline-flex items-center justify-center w-[15px] h-[15px] min-[390px]:w-4 min-[390px]:h-4 sm:w-[18px] sm:h-[18px] rounded-full shrink-0 ${
                          active ? 'bg-white/20' : 'bg-white/[0.12]'
                        }`}
                      >
                        <ToolEmblem
                          id={tool.id}
                          colorMode={
                            active && tool.id === 'cursor'
                              ? 'white'
                              : aiIconMode === 'black'
                                ? 'white'
                                : aiIconMode
                          }
                          className="w-[11px] h-[11px] sm:w-[14px] sm:h-[14px] shrink-0"
                        />
                      </span>
                      <span className="truncate">{tool.name}</span>
                    </button>
                  );
                })}
                {toolFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setToolFilter(null);
                      setVisibleCount(INITIAL_SHOWCASE_COUNT);
                    }}
                    className="hidden sm:inline-flex text-[12px] font-semibold text-[#7DD3FC] px-2 hover:underline whitespace-nowrap shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
              {toolFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setToolFilter(null);
                    setVisibleCount(INITIAL_SHOWCASE_COUNT);
                  }}
                  className="sm:hidden text-[11.5px] font-semibold text-[#7DD3FC] hover:underline whitespace-nowrap"
                >
                  Clear filter
                </button>
              )}
            </div>
          </div>

          {/* Stat numbers shown on tablet & desktop only (hidden on mobile) */}
          <div className="hidden sm:grid grid-cols-2 gap-2.5 sm:gap-3.5 shrink-0 sm:min-w-[300px] lg:min-w-[320px] xl:min-w-[350px]">
            <MagneticSparkStat
              label="Showcased"
              value={projects.length.toLocaleString()}
              variant="sky"
              floatClass="animate-stat-float"
              containerRef={bannerRef}
              attractStrength={22}
            />
            <MagneticSparkStat
              label="Total Plays"
              value={formatCompactCount(totalPlays)}
              title={totalPlays.toLocaleString()}
              variant="neutral"
              floatClass="animate-stat-float-delayed"
              containerRef={bannerRef}
              attractStrength={22}
            />
          </div>
        </div>
      </div>

      {/* Search showcase aligned left below banner + Latest Game (left) | Latest Apps and Games (right) */}
      <div className="pb-4 md:pb-6 border-b border-[#E2E8F0] dark:border-white/[0.08]">
        {/* Mobile & Tablet (< lg): Search showcase aligned left just below the banner */}
        <div className="lg:hidden mb-4">
          <div className="relative w-full max-w-md">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(INITIAL_SHOWCASE_COUNT);
              }}
              placeholder="Search showcase..."
              aria-label="Search showcase apps and games"
              className="w-full h-10 pl-9 pr-8 rounded-lg bg-[#F8FAFC] dark:bg-white/[0.05] border border-[#E2E8F0] dark:border-white/[0.12] text-[13px] text-[#0A0F1D] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setVisibleCount(INITIAL_SHOWCASE_COUNT);
                }}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)] items-stretch">
          {/* Left Column (Desktop lg+): Search showcase + Latest Game */}
          <aside
            aria-label="Search showcase and latest games"
            className="hidden lg:flex flex-col min-w-0 lg:pr-6"
          >
            <div className="relative mb-4 shrink-0">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(INITIAL_SHOWCASE_COUNT);
                }}
                placeholder="Search showcase..."
                aria-label="Search showcase apps and games"
                className="w-full h-9 pl-9 pr-8 rounded-lg bg-[#F8FAFC] dark:bg-white/[0.05] border border-[#E2E8F0] dark:border-white/[0.12] text-[13px] text-[#0A0F1D] dark:text-white placeholder:text-[#64748B] dark:placeholder:text-[#94A3B8] focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8] transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setVisibleCount(INITIAL_SHOWCASE_COUNT);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {latestGames.length > 0 && (
              <>
                <div className="flex items-center justify-between gap-2 mb-3 shrink-0">
                  <h2 className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.12em] text-[#0A0F1D] dark:text-white">
                    <Gamepad2 className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#7DD3FC]" />
                    <span>Latest Game</span>
                  </h2>
                </div>

                <div className="relative flex-1 min-h-0">
                  <div className="lg:absolute lg:inset-0 space-y-1.5 overflow-y-auto pr-1">
                    {latestGames.map((game) => (
                      <button
                        key={`top-latest-${game.id}`}
                        type="button"
                        onClick={() => onOpenProject(game)}
                        className="w-full group flex items-center gap-2.5 p-1.5 rounded-xl text-left hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] transition-colors"
                      >
                        <div className="relative w-[84px] aspect-[16/10] rounded-lg overflow-hidden bg-[#F1F5F9] dark:bg-[#060B17] shrink-0">
                          {game.imageUrl && (
                            <img
                              src={game.imageUrl}
                              alt={game.title}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-bold text-[#0A0F1D] dark:text-white group-hover:text-[#0284C7] dark:group-hover:text-[#7DD3FC] truncate transition-colors">
                            {game.title}
                          </p>
                          <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                            <Play className="w-2.5 h-2.5 fill-current" />
                            <span>{formatCompactCount(game.plays ?? 0)} plays</span>
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </aside>

          {/* Right Column: Latest Apps and Games (auto-rotating spotlight mixing both) */}
          {activeSpotlight && (
            <div
              className="@container flex flex-col min-w-0 lg:pl-6 lg:border-l border-[#CBD5E1] dark:border-white/[0.12]"
              onMouseEnter={() => setIsAppsPaused(true)}
              onMouseLeave={() => setIsAppsPaused(false)}
              onFocusCapture={() => setIsAppsPaused(true)}
              onBlurCapture={() => setIsAppsPaused(false)}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#0A0F1D] dark:text-white">
                  Latest Apps and Games
                </h2>
                <div className="flex items-center gap-2 sm:gap-3">
                  <span className="hidden sm:inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>{activeSpotlight.released}</span>
                  </span>
                    {spotlightItems.length > 1 && (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          aria-label="Previous featured item"
                          onClick={() =>
                            setActiveAppIndex(
                              (prev) => (prev - 1 + spotlightItems.length) % spotlightItems.length
                            )
                          }
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1221] text-[#334155] dark:text-[#CBD5E1] hover:border-[#090D16]/40 dark:hover:border-white/35 transition-colors"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-[11.5px] font-semibold tabular-nums text-[#64748B] dark:text-[#94A3B8] min-w-[34px] text-center">
                          {activeAppIndex + 1} / {spotlightItems.length}
                        </span>
                        <button
                          type="button"
                          aria-label="Next featured item"
                          onClick={() =>
                            setActiveAppIndex((prev) => (prev + 1) % spotlightItems.length)
                          }
                          className="w-7 h-7 rounded-full flex items-center justify-center border border-[#E2E8F0] dark:border-white/15 bg-white dark:bg-[#0B1221] text-[#334155] dark:text-[#CBD5E1] hover:border-[#090D16]/40 dark:hover:border-white/35 transition-colors"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex-1 flex flex-col justify-center rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] p-2.5 sm:p-4 lg:p-5 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.16)]">
                  <div className="grid grid-cols-1 @[48rem]:grid-cols-[minmax(0,1.45fr)_minmax(250px,0.85fr)] gap-4 sm:gap-5 @[48rem]:gap-6 items-center">
                    <button
                      type="button"
                      onClick={() => onOpenProject(activeSpotlight)}
                      className="group relative block w-full aspect-[16/10] overflow-hidden rounded-xl bg-[#F1F5F9] dark:bg-[#040914] border border-[#E2E8F0] dark:border-white/[0.1] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] shadow-[0_10px_28px_-16px_rgba(15,23,42,0.28)]"
                    >
                      {activeSpotlight.imageUrl && (
                        <img
                          src={activeSpotlight.imageUrl}
                          alt={activeSpotlight.imageAlt ?? activeSpotlight.title}
                          referrerPolicy="no-referrer"
                          loading="eager"
                          decoding="async"
                          style={{ objectPosition: activeSpotlightPosition }}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      )}
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#090D16]/78 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white">
                        {activeSpotlight.category === 'Game' ? (
                          <Gamepad2 className="w-3 h-3 text-[#FDE68A]" />
                        ) : (
                          <LayoutGrid className="w-3 h-3 text-[#7DD3FC]" />
                        )}
                        <span>{activeSpotlight.category}</span>
                      </span>
                    </button>

                    <div className="flex flex-col gap-3 sm:gap-3.5 min-w-0 px-1 sm:px-0">
                      <div>
                        <h3 className="font-display text-[1.45rem] sm:text-[1.75rem] @[56rem]:text-[1.95rem] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#0A0F1D] dark:text-white">
                          {activeSpotlight.title}
                        </h3>
                        <p className="text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-1">
                          by {activeSpotlight.author}
                          {activeSpotlight.genre ? ` · ${activeSpotlight.genre}` : ''}
                        </p>
                      </div>

                      <p className="text-[13.5px] sm:text-[14px] leading-relaxed text-[#334155] dark:text-[#CBD5E1] line-clamp-3 @[48rem]:line-clamp-4">
                        {activeSpotlight.description}
                      </p>

                      <div className="grid grid-cols-2 @[26rem]:grid-cols-3 gap-2 pt-0.5">
                        {activeSpotlight.model && (
                          <div className="rounded-xl bg-white dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.1] px-3 py-2 flex flex-col justify-center">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
                              AI
                            </span>
                            {activeSpotlightTools.length > 0 ? (
                              <div
                                className="flex items-center gap-1.5 mt-1 text-[#0A0F1D] dark:text-white"
                                title={activeSpotlight.model}
                                aria-label={`Built with ${activeSpotlightTools.map((t) => t.name).join(', ')}`}
                              >
                                {activeSpotlightTools.map((tool) => (
                                  <span key={tool.id} title={tool.name} className="inline-flex items-center">
                                    <ToolEmblem id={tool.id} colorMode={aiIconMode} className="w-[18px] h-[18px] shrink-0" />
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="block text-[12.5px] font-bold text-[#0A0F1D] dark:text-white truncate mt-0.5">
                                {activeSpotlight.model}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="rounded-xl bg-white dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.1] px-3 py-2">
                          <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
                            Prompt
                          </span>
                          <span className="block text-[12.5px] font-bold text-[#0A0F1D] dark:text-white tabular-nums mt-0.5">
                            {activeSpotlight.promptWords} words
                          </span>
                        </div>
                        {(activeSpotlight.plays ?? 0) > 0 && (
                          <div className="rounded-xl bg-white dark:bg-white/[0.06] border border-[#E2E8F0] dark:border-white/[0.1] px-3 py-2">
                            <span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-[#64748B] dark:text-[#94A3B8]">
                              Plays
                            </span>
                            <span className="block text-[12.5px] font-bold text-[#0A0F1D] dark:text-white tabular-nums mt-0.5">
                              {formatCompactCount(activeSpotlight.plays ?? 0)}
                            </span>
                          </div>
                        )}
                      </div>

                      {activeSpotlightHighlights.length > 0 && (
                        <ul className="hidden @[28rem]:flex flex-wrap gap-1.5 pt-0.5">
                          {activeSpotlightHighlights.slice(0, 4).map((item) => (
                            <li
                              key={item}
                              className="px-2.5 py-1 rounded-full bg-white dark:bg-white/[0.07] border border-[#E2E8F0] dark:border-white/[0.12] text-[11.5px] font-medium text-[#334155] dark:text-[#E2E8F0]"
                            >
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenProject(activeSpotlight)}
                          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#090D16] dark:bg-white hover:bg-[#1E293B] dark:hover:bg-[#E2E8F0] text-white dark:text-[#090D16] text-[13px] font-bold transition-colors"
                        >
                          <span>View details &amp; prompt</span>
                        </button>
                        {activeSpotlight.websiteUrl && (
                          <a
                            href={activeSpotlight.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-white dark:bg-white/[0.08] border border-[#E2E8F0] dark:border-white/[0.18] hover:border-[#090D16]/40 dark:hover:border-white/35 text-[#090D16] dark:text-white text-[13px] font-semibold transition-colors"
                          >
                            <span>
                              {activeSpotlight.category === 'Game' ? 'Play game' : 'Visit app'}
                            </span>
                            {activeSpotlight.category === 'Game' ? (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <ExternalLink className="w-3.5 h-3.5" />
                            )}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Auto-rotating thumbnail strip mixing latest apps & games */}
                {spotlightItems.length > 1 && (
                  <div
                    role="tablist"
                    aria-label="Latest apps and games carousel"
                    className="mt-3 flex items-stretch gap-2 overflow-x-auto no-scrollbar snap-x @[36rem]:grid @[36rem]:grid-cols-6 @[36rem]:overflow-visible"
                  >
                    {spotlightItems.map((item, idx) => {
                      const isActive = idx === activeAppIndex;
                      const itemTools = resolveAiToolsFromModel(item.model);
                      return (
                        <button
                          key={`spotlight-tab-${item.id}`}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => setActiveAppIndex(idx)}
                          className={`group shrink-0 snap-start w-[calc((100%-16px)/2.6)] min-w-[110px] @[36rem]:w-auto @[36rem]:min-w-0 text-left rounded-xl overflow-hidden border transition-all bg-white dark:bg-[#0B1221] ${
                            isActive
                              ? 'border-[#0284C7] dark:border-[#38BDF8] ring-1 ring-[#0284C7]/40 dark:ring-[#38BDF8]/40 shadow-sm'
                              : 'border-[#E2E8F0] dark:border-white/[0.1] opacity-75 hover:opacity-100 hover:border-[#94A3B8] dark:hover:border-white/25'
                          }`}
                        >
                          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#F1F5F9] dark:bg-[#060B17]">
                            {item.imageUrl && (
                              <img
                                src={item.imageUrl}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                loading="lazy"
                                decoding="async"
                                className="absolute inset-0 w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
                              />
                            )}
                          </div>
                          <div className="px-2 py-1.5 flex items-center justify-between gap-1.5">
                            <div className="min-w-0">
                              <span
                                className={`block text-[11px] font-semibold truncate ${
                                  isActive
                                    ? 'text-[#0284C7] dark:text-[#7DD3FC]'
                                    : 'text-[#334155] dark:text-[#CBD5E1]'
                                }`}
                              >
                                {item.title}
                              </span>
                              <span className="block text-[9.5px] font-medium uppercase tracking-[0.06em] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                                {item.category}
                              </span>
                            </div>
                            {itemTools.length > 0 && (
                              <span
                                title={item.model}
                                className="inline-flex items-center gap-0.5 shrink-0 text-[#0A0F1D] dark:text-white"
                              >
                                {itemTools.slice(0, 2).map((tool) => (
                                  <ToolEmblem key={tool.id} id={tool.id} colorMode={aiIconMode} className="w-3 h-3 shrink-0" />
                                ))}
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
        </div>
      </div>

      {/* Mobile & Tablet (< lg): horizontal Latest Games strip using shared ProjectCard */}
      {latestGames.length > 0 && (
        <div className="lg:hidden pt-4 pb-2 md:pt-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="inline-flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-[0.12em] text-[#0A0F1D] dark:text-white">
              <Gamepad2 className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#7DD3FC]" />
              <span>Latest Games</span>
            </h2>
            <span className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
              {latestGames.length} games
            </span>
          </div>
          <div className="flex items-stretch gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar pb-1 snap-x">
            {latestGames.map((game) => {
              const isLiked = likedIds.includes(game.id);
              const isOwner = Boolean(
                game.isUserSubmitted && currentUserUid && game.ownerId === currentUserUid
              );
              return (
                <div
                  key={`mob-latest-${game.id}`}
                  className="shrink-0 w-[190px] sm:w-[220px] snap-start"
                >
                  <ProjectCard
                    project={game}
                    isSaved={savedIds.includes(game.id)}
                    isLiked={isLiked}
                    likeCount={(game.likes ?? 0) + (isLiked ? 1 : 0)}
                    canEditImage={isOwner}
                    isSiteOwner={isSiteOwner}
                    cardScale={cardScale}
                    cardLayout={cardLayout}
                    cardDarkOverlay={cardDarkOverlay}
                    showAiBadge
                    aiIconMode={aiIconMode}
                    onToggleSave={onToggleSave}
                    onToggleLike={onToggleLike}
                    onOpen={onOpenProject}
                    onUpdateImage={isOwner ? onUpdateImage : undefined}
                    currentAdminRank={isSiteOwner && getAdminRank ? getAdminRank(game) : null}
                    onAdminSetRank={isSiteOwner ? onAdminSetRank : undefined}
                    onAdminEdit={isSiteOwner ? onAdminEdit : undefined}
                    onAdminDelete={isSiteOwner ? onAdminDelete : undefined}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Marketplace two-column layout: Left sticky categories sidebar + Right card grid */}
      <div
        ref={gridTopRef}
        className="pt-5 md:pt-7 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)] gap-6 lg:gap-8 items-start"
      >
        {/* Left Sidebar (Desktop lg+) */}
        <aside
          aria-label="Browse showcase categories and filters"
          className="hidden lg:flex flex-col gap-6 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto pr-5 border-r border-[#E2E8F0] dark:border-white/[0.08]"
        >
          {/* Primary Type Filters (no "All work" row — clicking an active type returns to all) */}
          <div className="space-y-1.5">
            <h3 className="px-2.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              Categories
            </h3>
            <ul className="space-y-0.5">
              {(['Game', 'App', 'Dashboard'] as ShowcaseCategory[]).map((cat) => {
                const active = category === cat && !genreFilter && !collectionFilter;
                const label =
                  cat === 'Game'
                    ? 'Games'
                    : cat === 'App'
                      ? 'Apps'
                      : 'Dashboards';
                const Icon =
                  cat === 'Game'
                    ? Gamepad2
                    : cat === 'App'
                      ? LayoutGrid
                      : Monitor;
                return (
                  <li key={cat}>
                    <button
                      type="button"
                      onClick={() => {
                        setCategory((prev) => (prev === cat && !genreFilter && !collectionFilter ? 'All' : cat));
                        setGenreFilter(null);
                        setCollectionFilter(null);
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] font-semibold'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] hover:text-[#0A0F1D] dark:hover:text-white font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 truncate">
                        <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                        <span className="truncate">{label}</span>
                      </span>
                      <span
                        className={`text-[12px] tabular-nums shrink-0 ${
                          active
                            ? 'text-white/75 dark:text-[#090D16]/70'
                            : 'text-[#64748B] dark:text-[#94A3B8]'
                        }`}
                      >
                        {categoryCounts[cat]}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Genres / Sub-categories */}
          {genreOptions.length > 0 && (
            <div className="space-y-1.5 pt-4 border-t border-[#E2E8F0] dark:border-white/[0.08]">
              <h3 className="px-2.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Genres
              </h3>
              <ul className="space-y-0.5">
                {genreOptions.map((item) => {
                  const active = genreFilter === item.name;
                  return (
                    <li key={item.name}>
                      <button
                        type="button"
                        onClick={() => {
                          setGenreFilter((prev) => (prev === item.name ? null : item.name));
                          setVisibleCount(INITIAL_SHOWCASE_COUNT);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#E0F2FE] dark:bg-[#0EA5E9]/20 text-[#0369A1] dark:text-[#7DD3FC] font-semibold'
                            : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] hover:text-[#0A0F1D] dark:hover:text-white font-medium'
                        }`}
                      >
                        <span className="truncate">{item.name}</span>
                        <span
                          className={`text-[12px] tabular-nums shrink-0 ${
                            active
                              ? 'text-[#0369A1]/80 dark:text-[#7DD3FC]/80'
                              : 'text-[#64748B] dark:text-[#94A3B8]'
                          }`}
                        >
                          {item.count}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* Collections */}
          {(collectionCounts.multiplayer > 0 || collectionCounts.highGraphics > 0) && (
            <div className="space-y-1.5 pt-4 border-t border-[#E2E8F0] dark:border-white/[0.08]">
              <h3 className="px-2.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                Collections
              </h3>
              <ul className="space-y-0.5">
                {collectionCounts.multiplayer > 0 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setCollectionFilter((prev) => (prev === 'multiplayer' ? null : 'multiplayer'));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                        collectionFilter === 'multiplayer'
                          ? 'bg-[#E0F2FE] dark:bg-[#0EA5E9]/20 text-[#0369A1] dark:text-[#7DD3FC] font-semibold'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] hover:text-[#0A0F1D] dark:hover:text-white font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Users className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                        <span>Multiplayer</span>
                      </span>
                      <span className="text-[12px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {collectionCounts.multiplayer}
                      </span>
                    </button>
                  </li>
                )}
                {collectionCounts.highGraphics > 0 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        setCollectionFilter((prev) => (prev === 'highGraphics' ? null : 'highGraphics'));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                        collectionFilter === 'highGraphics'
                          ? 'bg-[#E0F2FE] dark:bg-[#0EA5E9]/20 text-[#0369A1] dark:text-[#7DD3FC] font-semibold'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] hover:text-[#0A0F1D] dark:hover:text-white font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                        <span>High graphics</span>
                      </span>
                      <span className="text-[12px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {collectionCounts.highGraphics}
                      </span>
                    </button>
                  </li>
                )}
              </ul>
            </div>
          )}

          {/* Built with AI tool */}
          <div className="space-y-1.5 pt-4 border-t border-[#E2E8F0] dark:border-white/[0.08]">
            <h3 className="px-2.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
              AI Tool
            </h3>
            <ul className="space-y-0.5">
              {FEATURED_AI_TOOLS.map((tool) => {
                const active = toolFilter === tool.id;
                return (
                  <li key={tool.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setToolFilter((prev) => (prev === tool.id ? null : tool.id));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E0F2FE] dark:bg-[#0EA5E9]/20 text-[#0369A1] dark:text-[#7DD3FC] font-semibold'
                          : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] hover:text-[#0A0F1D] dark:hover:text-white font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <ToolEmblem id={tool.id} colorMode={aiIconMode} className="w-3.5 h-3.5 shrink-0" />
                        <span>{tool.name}</span>
                      </span>
                      <span className="text-[12px] tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                        {toolCounts[tool.id] ?? 0}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#E2E8F0] dark:border-white/15 text-[12.5px] font-semibold text-[#334155] dark:text-[#CBD5E1] hover:text-[#0A0F1D] dark:hover:text-white hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset filters</span>
            </button>
          )}
        </aside>

        {/* Right Column: Mobile filter bar + Marketplace header + Card grid */}
        <div className="min-w-0">
          {/* Mobile & Tablet (< lg) category bar & collapsible filter drawer */}
          <div className="lg:hidden space-y-3 mb-4">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['Game', 'App', 'Dashboard'] as ShowcaseCategory[]).map((cat) => {
                const active = category === cat && !genreFilter && !collectionFilter;
                const label =
                  cat === 'Game'
                    ? 'Games'
                    : cat === 'App'
                      ? 'Apps'
                      : 'Dashboards';
                return (
                  <button
                    key={`mob-cat-${cat}`}
                    type="button"
                    onClick={() => {
                      setCategory((prev) => (prev === cat && !genreFilter && !collectionFilter ? 'All' : cat));
                      setGenreFilter(null);
                      setCollectionFilter(null);
                      setVisibleCount(INITIAL_SHOWCASE_COUNT);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12.5px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                        : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="tabular-nums opacity-70">{categoryCounts[cat]}</span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={mobileFiltersOpen}
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[12.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  mobileFiltersOpen || genreFilter || collectionFilter
                    ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                    : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Filters</span>
              </button>
            </div>

            {mobileFiltersOpen && (
              <div className="rounded-xl border border-[#E2E8F0] dark:border-white/12 bg-[#F8FAFC] dark:bg-[#0B1221] p-3.5 space-y-3">
                {genreOptions.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8]">
                      Categories
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {genreOptions.map((item) => {
                        const active = genreFilter === item.name;
                        return (
                          <button
                            key={`mob-genre-${item.name}`}
                            type="button"
                            onClick={() => {
                              setGenreFilter((prev) => (prev === item.name ? null : item.name));
                              setVisibleCount(INITIAL_SHOWCASE_COUNT);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                              active
                                ? 'bg-[#0284C7] text-white border-transparent'
                                : 'bg-white dark:bg-white/[0.06] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/12'
                            }`}
                          >
                            {item.name} · {item.count}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E2E8F0] dark:border-white/[0.08]">
                  {collectionCounts.multiplayer > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCollectionFilter((prev) => (prev === 'multiplayer' ? null : 'multiplayer'));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                        collectionFilter === 'multiplayer'
                          ? 'bg-[#0284C7] text-white border-transparent'
                          : 'bg-white dark:bg-white/[0.06] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/12'
                      }`}
                    >
                      Multiplayer · {collectionCounts.multiplayer}
                    </button>
                  )}
                  {collectionCounts.highGraphics > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCollectionFilter((prev) => (prev === 'highGraphics' ? null : 'highGraphics'));
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                        collectionFilter === 'highGraphics'
                          ? 'bg-[#0284C7] text-white border-transparent'
                          : 'bg-white dark:bg-white/[0.06] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/12'
                      }`}
                    >
                      High graphics · {collectionCounts.highGraphics}
                    </button>
                  )}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="ml-auto text-[12px] font-semibold text-[#0284C7] dark:text-[#7DD3FC] hover:underline"
                    >
                      Reset all
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b border-[#E2E8F0] dark:border-white/[0.08]">
            <div className="min-w-0">
              <h2 className={SECTION_HEADING_CLASS}>{activeCategoryLabel}</h2>
              <p className="text-[12.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums mt-0.5">
                Showing {visibleItems.length} of {filtered.length}{' '}
                {filtered.length === 1 ? 'build' : 'builds'}
                {toolFilter ? (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span>{' '}
                    {FEATURED_AI_TOOLS.find((t) => t.id === toolFilter)?.name}
                  </>
                ) : null}
                {hasActiveFilters && (
                  <>
                    {' '}
                    <span aria-hidden="true">·</span>{' '}
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="font-semibold text-[#0284C7] dark:text-[#7DD3FC] hover:underline"
                    >
                      Clear
                    </button>
                  </>
                )}
              </p>
            </div>

            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as 'featured' | 'plays' | 'title')}
              aria-label="Sort showcase builds"
              className="h-9 px-3 text-[12.5px] font-semibold rounded-lg bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-white/15 text-[#090D16] dark:text-white focus:outline-none focus:border-[#0284C7] dark:focus:border-[#38BDF8] shrink-0"
            >
              <option value="featured">Curated</option>
              <option value="plays">Most played</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>

          {/* Right Card Grid */}
          {visibleItems.length > 0 ? (
            <>
              <div
                style={gridStyle}
                className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 xl:gap-5 items-stretch"
              >
                {visibleItems.map((project) => {
                  const isOwner = Boolean(
                    project.isUserSubmitted && currentUserUid && project.ownerId === currentUserUid
                  );
                  const isLiked = likedIds.includes(project.id);
                  return (
                    <ProjectCard
                      key={`showcase-market-${project.id}`}
                      project={project}
                      isSaved={savedIds.includes(project.id)}
                      isLiked={isLiked}
                      likeCount={(project.likes ?? 0) + (isLiked ? 1 : 0)}
                      canEditImage={isOwner}
                      isSiteOwner={isSiteOwner}
                      cardScale={cardScale}
                      cardLayout={cardLayout}
                      cardDarkOverlay={cardDarkOverlay}
                      showAiBadge
                      aiIconMode={aiIconMode}
                      onToggleSave={onToggleSave}
                      onToggleLike={onToggleLike}
                      onOpen={onOpenProject}
                      onUpdateImage={isOwner ? onUpdateImage : undefined}
                      currentAdminRank={isSiteOwner && getAdminRank ? getAdminRank(project) : null}
                      onAdminSetRank={isSiteOwner ? onAdminSetRank : undefined}
                      onAdminEdit={isSiteOwner ? onAdminEdit : undefined}
                      onAdminDelete={isSiteOwner ? onAdminDelete : undefined}
                    />
                  );
                })}
              </div>

              {filtered.length > INITIAL_SHOWCASE_COUNT && (
                <div className="mt-7 flex justify-center">
                  {remaining > 0 ? (
                    <button
                      type="button"
                      onClick={() => setVisibleCount(filtered.length)}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35 text-[#090D16] dark:text-white text-[13.5px] font-semibold transition-all shadow-sm hover:shadow-md"
                    >
                      <span>Show more ({remaining} more)</span>
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setVisibleCount(INITIAL_SHOWCASE_COUNT);
                        gridTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35 text-[#090D16] dark:text-white text-[13.5px] font-semibold transition-all shadow-sm"
                    >
                      <span>Show less</span>
                      <ChevronUp className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#0F172A] px-6 py-16 text-center space-y-3">
              <h3 className="font-display text-xl font-bold text-[#0A0F1D] dark:text-white">
                No showcase builds match those filters
              </h3>
              <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
                Try clearing a category, AI tool, or search term to browse more apps and games.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-5 py-2.5 rounded-lg bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[13px] font-bold"
              >
                Reset filters
              </button>
            </div>
          )}
        </div>
      </div>

    </SectionContainer>
  );
}
