import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  BarChart3,
  Box,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  ExternalLink,
  Gamepad2,
  LayoutGrid,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import { applyRankedSlots, type RankingSlot } from '../lib/admin';
import type { CardLayoutMode } from '../lib/designConfig';
import { formatPromptWithReference, loadPromptText } from '../lib/promptStore';
import { LeaderboardMountainBackdrop } from './LeaderboardMountainBackdrop';
import { MagneticSparkStat } from './MagneticSparkStat';
import { formatCompactCount } from './ProjectCard';
import {
  ProjectCardGrid,
  SECTION_HEADING_CLASS,
  SectionContainer,
} from './SectionLayout';

interface LeaderboardProps {
  projects: ShowcaseProject[];
  gameFeaturedIds?: string[];
  appFeaturedIds?: string[];
  savedIds?: string[];
  likedIds?: string[];
  currentUserUid?: string | null;
  isSiteOwner?: boolean;
  cardScale?: number;
  cardLayout?: CardLayoutMode;
  cardDarkOverlay?: boolean;
  containerStyle?: CSSProperties;
  gridStyle?: CSSProperties;
  onToggleSave?: (id: string) => void;
  onToggleLike?: (id: string) => void;
  onOpenProject: (project: ShowcaseProject) => void;
  onUpdateImage?: (id: string, dataUrl: string | null) => Promise<void>;
  getAdminRank?: (project: ShowcaseProject) => RankingSlot | null;
  onAdminSetRank?: (slot: RankingSlot, projectId: string) => void;
  onAdminEdit?: (project: ShowcaseProject) => void;
  onAdminDelete?: (project: ShowcaseProject) => void;
}

const INITIAL_COUNT = 40;
const LOAD_STEP = 40;

function getPlayBarPercent(plays: number, maxPlays: number): number {
  if (plays <= 0 || maxPlays <= 0) return 0;
  // Log scale keeps #1 at 100% while keeping lower ranks visibly proportional instead of flat at 4%.
  const ratio = Math.log1p(plays) / Math.log1p(maxPlays);
  return Math.max(6, Math.min(100, Math.round(ratio * 100)));
}

function isThreeDGame(project: ShowcaseProject): boolean {
  if (project.category !== 'Game') return false;
  const hay = [
    project.title,
    project.genre ?? '',
    project.summary ?? '',
    project.description ?? '',
    project.prompt ?? '',
    project.model ?? '',
    ...(project.tags ?? []),
  ].join(' ');
  return /\b(3d|three\.?js|webgl|webgpu|first-person|third-person|isometric 3d|low-poly)\b/i.test(
    hay
  );
}

export function Leaderboard({
  projects,
  gameFeaturedIds = [],
  appFeaturedIds = [],
  savedIds = [],
  likedIds = [],
  currentUserUid,
  isSiteOwner = false,
  cardScale = 1,
  cardLayout = 'standard',
  cardDarkOverlay = false,
  containerStyle,
  gridStyle,
  onToggleSave = () => {},
  onToggleLike,
  onOpenProject,
  onUpdateImage,
  getAdminRank,
  onAdminSetRank,
  onAdminEdit,
  onAdminDelete,
}: LeaderboardProps) {
  const [boardMode, setBoardMode] = useState<'Game' | 'App'>('Game');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_COUNT);
  const bannerRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const isAppsMode = boardMode === 'App';

  const allGames = useMemo(() => {
    const sorted = projects
      .filter((p) => p.category === 'Game')
      .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title));
    return applyRankedSlots(sorted, gameFeaturedIds);
  }, [projects, gameFeaturedIds]);

  const allApps = useMemo(() => {
    const sorted = projects
      .filter((p) => p.category === 'App' || p.category === 'Dashboard')
      .sort(
        (a, b) =>
          (b.plays ?? 0) - (a.plays ?? 0) ||
          (b.likes ?? 0) - (a.likes ?? 0) ||
          a.title.localeCompare(b.title)
      );
    return applyRankedSlots(sorted, appFeaturedIds);
  }, [projects, appFeaturedIds]);

  const activeItems = isAppsMode ? allApps : allGames;

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const rankedGames = useMemo(() => {
    if (!normalizedQuery) return activeItems;

    return activeItems.filter((g) => {
      const haystack = [
        g.title,
        g.author,
        g.genre ?? '',
        g.model ?? '',
        g.description ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [activeItems, normalizedQuery]);

  const maxPlays = useMemo(
    () => Math.max(1, ...rankedGames.map((g) => g.plays ?? 0)),
    [rankedGames]
  );
  const totalPlays = useMemo(
    () => rankedGames.reduce((sum, g) => sum + (g.plays ?? 0), 0),
    [rankedGames]
  );

  const isSearching = normalizedQuery.length > 0;
  const podiumGames = isSearching ? [] : rankedGames.slice(0, 3);
  const listGames = isSearching
    ? rankedGames.slice(0, visibleCount)
    : rankedGames.slice(3, visibleCount);
  const remainingCount = Math.max(0, rankedGames.length - visibleCount);
  const canCollapse = visibleCount > INITIAL_COUNT;

  // Diverse fresh suggestions at the bottom (prefer distinct genres/segments & skip top 3 podium)
  const suggestedGames = useMemo(() => {
    const topIds = new Set(activeItems.slice(0, 3).map((g) => g.id));
    const pool = activeItems.filter((g) => Boolean(g.imageUrl) && !topIds.has(g.id));
    const picked: ShowcaseProject[] = [];
    const seenGenres = new Set<string>();

    for (const g of pool) {
      const genre = (g.genre ?? 'Other').trim();
      if (!seenGenres.has(genre)) {
        seenGenres.add(genre);
        picked.push(g);
        if (picked.length === 8) return picked;
      }
    }

    for (const g of pool) {
      if (!picked.some((p) => p.id === g.id)) {
        picked.push(g);
        if (picked.length === 8) break;
      }
    }
    return picked;
  }, [activeItems]);

  const handleCopyPrompt = async (e: React.MouseEvent, project: ShowcaseProject) => {
    e.stopPropagation();
    try {
      const fullPrompt = await loadPromptText(project.id, project.prompt);
      const formatted = formatPromptWithReference(fullPrompt || project.summary, {
        title: project.title,
        category: project.category,
        websiteUrl: project.websiteUrl,
      });
      await navigator.clipboard.writeText(formatted);
      setCopiedId(project.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === project.id ? null : prev));
      }, 1500);
    } catch {
      setCopiedId(null);
    }
  };

  if (allGames.length === 0 && allApps.length === 0) return null;

  const podiumOrderClass = (rank: number) => {
    if (rank === 1) return 'order-1 md:order-2 md:-translate-y-3 md:scale-[1.03] z-10';
    if (rank === 2) return 'order-2 md:order-1 md:translate-y-2';
    return 'order-3 md:order-3 md:translate-y-3';
  };

  return (
    <section
      id="leaderboard"
      className="relative w-full scroll-mt-16 pb-16 sm:pb-20 bg-white dark:bg-[#060913]"
    >
      {/* Leaderboard hero banner filled with small game icons in a middle -> peak -> dip -> middle mountain wave */}
      <div
        ref={bannerRef}
        className="relative w-full overflow-hidden bg-gradient-to-b from-[#040914] via-[#071329] to-[#0A1A36] border-b border-[#F5C542]/20 text-white"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F5C542]/65 to-transparent"
        />
        <LeaderboardMountainBackdrop />

        <SectionContainer
          withPaddingY
          style={containerStyle}
          className="relative z-10"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 md:gap-5 lg:gap-6">
            {/* Left: Heading + Search Bar */}
            <div className="w-full min-w-0 sm:flex-1 sm:max-w-[330px] md:max-w-[370px] lg:max-w-[540px]">
              <h1 className="flex items-center gap-3 font-display text-[2rem] sm:text-[2.65rem] font-extrabold tracking-[-0.035em] text-white leading-[1.08]">
                <span className="inline-flex items-center justify-center w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#F5C542]/[0.12] border border-[#F5C542]/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] shrink-0">
                  <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6 text-[#F5C542]" />
                </span>
                <span>Leaderboard</span>
              </h1>

              <p className="text-[14.5px] sm:text-[15.5px] text-[#CBD5E1] font-medium mt-2.5">
                {isAppsMode ? (
                  'Top curated apps ranked by community activity.'
                ) : (
                  <>
                    <span className="sm:hidden">
                      Top community-built games ranked
                      <br />
                      by total plays
                    </span>
                    <span className="hidden sm:inline">
                      Top community-built games ranked by total plays.
                    </span>
                  </>
                )}
              </p>

              {/* Pill search bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  document
                    .getElementById('leaderboard-results')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="mt-5 relative flex items-center w-full max-w-[510px] h-[50px] sm:h-[52px] rounded-full bg-white shadow-[0_12px_30px_-14px_rgba(0,0,0,0.55)] pl-4.5 pr-1.5"
              >
                <Search className="w-4.5 h-4.5 text-[#334155] shrink-0" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(INITIAL_COUNT);
                  }}
                  placeholder={
                    isAppsMode
                      ? 'Search apps, creators or segments'
                      : 'Search games, creators or genres'
                  }
                  aria-label={isAppsMode ? 'Search leaderboard apps' : 'Search leaderboard games'}
                  className="flex-1 min-w-0 bg-transparent px-3 text-[14.5px] font-medium text-[#0A0F1D] placeholder:text-[#475569] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setVisibleCount(INITIAL_COUNT);
                    }}
                    aria-label="Clear leaderboard search"
                    className="p-1.5 mr-1 text-[#64748B] hover:text-[#0A0F1D]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label={isAppsMode ? 'Search apps' : 'Search games'}
                  className="w-10 h-10 rounded-full bg-[#090D16] hover:bg-[#1E293B] text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  <Search className="w-4 h-4" />
                </button>
              </form>

              {/* Mobile-only compact Games / Apps toggle placed below the search bar */}
              <div className="sm:hidden mt-4 flex items-center">
                <div
                  role="tablist"
                  aria-label="Switch between Games and Apps"
                  className="relative inline-grid grid-cols-2 items-center p-0.5 rounded-full bg-[#0E1E3B]/92 border border-white/[0.16] shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] shrink-0"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-gradient-to-r from-[#FEF08A] via-[#F5C542] to-[#D97706] shadow-[0_4px_12px_-4px_rgba(245,197,66,0.72)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                      isAppsMode ? 'translate-x-full' : 'translate-x-0'
                    }`}
                  />
                  {(['Game', 'App'] as const).map((mode) => {
                    const active = boardMode === mode;
                    const Icon = mode === 'Game' ? Gamepad2 : LayoutGrid;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setBoardMode(mode);
                          setVisibleCount(INITIAL_COUNT);
                        }}
                        className={`relative z-10 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-full text-[11.5px] font-bold transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]/70 ${
                          active ? 'text-[#1A1202]' : 'text-white/80 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3 h-3 shrink-0" />
                        <span>{mode === 'Game' ? 'Games' : 'Apps'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right: 3 stat tiles (tablet & desktop right side; hidden on mobile) */}
            <div className="hidden sm:grid grid-cols-3 gap-2 lg:gap-3.5 shrink-0 sm:w-[290px] md:w-[348px] lg:w-auto lg:min-w-[495px]">
              <MagneticSparkStat
                label="Total Plays"
                value={formatCompactCount(totalPlays)}
                title={totalPlays.toLocaleString()}
                variant="sky"
                labelClassName="text-[#F5C542]"
                floatClass="animate-stat-float"
                containerRef={bannerRef}
                attractStrength={24}
                compact
              />
              <MagneticSparkStat
                label="Total Games"
                value={allGames.length.toLocaleString()}
                variant="neutral"
                labelClassName="text-[#F5C542]"
                floatClass="animate-stat-float-delayed"
                containerRef={bannerRef}
                attractStrength={24}
                compact
              />
              <MagneticSparkStat
                label="Total Apps"
                value={allApps.length.toLocaleString()}
                variant="neutral"
                labelClassName="text-[#F5C542]"
                floatClass="animate-stat-float-slow"
                containerRef={bannerRef}
                attractStrength={24}
                compact
              />
            </div>
          </div>

          {/* Games / Apps sliding toggle switch (tablet & desktop) */}
          <div className="hidden sm:flex mt-6 items-center">
            <div
              role="tablist"
              aria-label="Switch between Games and Apps"
              className="relative inline-grid grid-cols-2 items-center p-1 rounded-full bg-[#0E1E3B]/92 border border-white/[0.16] shadow-[inset_0_1px_2px_rgba(0,0,0,0.35)] min-w-[244px]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-full bg-gradient-to-r from-[#FEF08A] via-[#F5C542] to-[#D97706] shadow-[0_6px_18px_-6px_rgba(245,197,66,0.72)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isAppsMode ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              {(['Game', 'App'] as const).map((mode) => {
                const active = boardMode === mode;
                const Icon = mode === 'Game' ? Gamepad2 : LayoutGrid;
                const count = mode === 'Game' ? allGames.length : allApps.length;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setBoardMode(mode);
                      setVisibleCount(INITIAL_COUNT);
                    }}
                    className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold transition-colors duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5C542]/70 ${
                      active ? 'text-[#1A1202]' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{mode === 'Game' ? 'Games' : 'Apps'}</span>
                    <span
                      className={`text-[11px] font-semibold tabular-nums ${
                        active ? 'text-[#1A1202]/70' : 'text-white/50'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </SectionContainer>
      </div>

      {/* Results section with subtle champagne-and-navy horizon glow tying into the leadership banner */}
      <div className="relative w-full overflow-x-clip">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[320px] bg-[radial-gradient(ellipse_70%_90%_at_50%_0%,rgba(245,197,66,0.08),rgba(29,78,216,0.04)_48%,transparent_78%)] dark:bg-[radial-gradient(ellipse_70%_95%_at_50%_0%,rgba(245,197,66,0.09),rgba(30,64,175,0.09)_46%,transparent_80%)]"
        />
      <SectionContainer
        id="leaderboard-results"
        withPaddingY
        style={containerStyle}
        className="relative z-10 scroll-mt-20"
      >
        {/* Active search summary */}
        {isSearching && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[13.5px] text-[#475569] dark:text-[#94A3B8]">
              Showing{' '}
              <span className="font-bold text-[#0A0F1D] dark:text-white tabular-nums">
                {rankedGames.length}
              </span>{' '}
              {rankedGames.length === 1
                ? isAppsMode ? 'app' : 'game'
                : isAppsMode ? 'apps' : 'games'}{' '}
              matching{' '}
              <span className="font-semibold text-[#0284C7] dark:text-[#7DD3FC]">
                &ldquo;{searchQuery.trim()}&rdquo;
              </span>
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setVisibleCount(INITIAL_COUNT);
              }}
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0284C7] dark:text-[#69C8FF] hover:underline"
            >
              <X className="w-3.5 h-3.5" />
              <span>Clear search</span>
            </button>
          </div>
        )}

        {/* Empty search state */}
        {rankedGames.length === 0 && (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0A162D]/70 px-6 py-14 text-center">
            {isAppsMode ? (
              <LayoutGrid className="w-9 h-9 mx-auto text-[#94A3B8] mb-3" />
            ) : (
              <Gamepad2 className="w-9 h-9 mx-auto text-[#94A3B8] mb-3" />
            )}
            <h2 className="font-display text-[18px] font-bold text-[#0A0F1D] dark:text-white">
              {isAppsMode ? 'No apps found' : 'No games found'}
            </h2>
            <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8] mt-1">
              Try a different keyword or clear the search.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setVisibleCount(INITIAL_COUNT);
              }}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0A0F1D] dark:bg-white text-white dark:text-[#0A0F1D] text-[13px] font-semibold hover:opacity-90 transition-opacity"
            >
              <span>Clear search</span>
            </button>
          </div>
        )}

        {/* Top 3 elevated podium cards (compact rows on mobile; #2 left, #1 center hero, #3 right on desktop) */}
        {podiumGames.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 md:gap-5 mb-3 md:mb-11 md:items-end pt-1">
            {podiumGames.map((game, idx) => {
              const rank = idx + 1;
              const isCopied = copiedId === game.id;
              const isChamp = rank === 1;
              const is3D = isThreeDGame(game);

              return (
                <article
                  key={game.id}
                  onClick={() => onOpenProject(game)}
                  className={`group relative cursor-pointer rounded-xl md:rounded-2xl bg-[#0B1120] border border-white/[0.1] hover:border-white/25 transition-all duration-300 md:hover:-translate-y-1 overflow-hidden flex flex-col ${podiumOrderClass(rank)}`}
                >
                  {/* Mobile-only compact row card: rank number, thumbnail, name, proportional play bar, and plays */}
                  <div className="md:hidden flex items-center gap-2.5 px-2.5 py-2">
                    <span
                      className={`w-6 h-6 rounded-md inline-flex items-center justify-center font-mono text-[11px] font-extrabold tabular-nums shrink-0 ${
                        isChamp
                          ? 'bg-white text-[#0A0F1D]'
                          : rank === 2
                            ? 'bg-white/18 border border-white/25 text-white'
                            : 'bg-white/[0.08] border border-white/15 text-white/90'
                      }`}
                    >
                      {rank}
                    </span>

                    <div className="w-12 h-8 rounded-md overflow-hidden bg-[#04060D] border border-white/[0.12] shrink-0">
                      {game.imageUrl && (
                        <img
                          src={game.imageUrl}
                          alt={game.imageAlt ?? game.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <h2 className="font-display text-[13px] font-bold text-white truncate leading-tight">
                        {game.title}
                      </h2>
                      <div className="mt-1 w-full h-1 rounded-full bg-white/[0.09] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ${
                            isChamp
                              ? 'bg-gradient-to-r from-[#F59E0B] via-[#FBBF24] to-[#FEF08A]'
                              : rank === 2
                                ? 'bg-gradient-to-r from-[#94A3B8] via-[#CBD5E1] to-white'
                                : 'bg-gradient-to-r from-[#1D6BFF] via-[#38BDF8] to-[#7DD3FC]'
                          }`}
                          style={{ width: `${getPlayBarPercent(game.plays ?? 0, maxPlays)}%` }}
                        />
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-white/95 tabular-nums shrink-0">
                      <Play className="w-2.5 h-2.5 fill-[#38BDF8] text-[#38BDF8] shrink-0" />
                      {(game.plays ?? 0).toLocaleString()}
                    </span>
                  </div>

                  {/* Tablet & Desktop full podium card */}
                  <div className="hidden md:flex flex-col flex-1">
                    <div
                      className={`relative w-full overflow-hidden bg-[#04060D] ${
                        isChamp ? 'aspect-[16/10]' : 'aspect-[16/9]'
                      }`}
                    >
                      {game.imageUrl && (
                        <img
                          src={game.imageUrl}
                          alt={game.imageAlt ?? game.title}
                          referrerPolicy="no-referrer"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#060911]/95 via-[#060911]/35 to-transparent" />

                      {/* Top 3 clean minimal rank badges */}
                      <span className="absolute top-3 left-3 flex items-center gap-1.5">
                        {isChamp ? (
                          <span className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full bg-white text-[#0A0F1D] text-[12.5px] font-black tabular-nums shadow-md">
                            <Crown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.4} />
                            <span>1</span>
                          </span>
                        ) : rank === 2 ? (
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#0B1221]/82 border border-white/25 text-white text-[12px] font-extrabold tabular-nums">
                            {rank}
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/78 border border-white/18 text-white/90 text-[12px] font-extrabold tabular-nums">
                            {rank}
                          </span>
                        )}
                      </span>

                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        {is3D && (
                          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#0B1221]/82 border border-white/20 text-white text-[10.5px] font-bold tracking-wide">
                            <Box className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                            <span>3D</span>
                          </span>
                        )}
                        <span className="px-2.5 py-1 rounded-full bg-black/78 text-[11px] font-semibold text-white/90 border border-white/15">
                          {game.genre ?? game.category}
                        </span>
                      </div>

                      <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                        <div className="min-w-0">
                          <h2
                            className={`font-display font-extrabold tracking-[-0.025em] truncate text-white ${
                              isChamp ? 'text-[20px] sm:text-[21px]' : 'text-[17.5px]'
                            }`}
                          >
                            {game.title}
                          </h2>
                          <p className="text-[12px] text-[#CBD5E1] truncate">
                            by {game.author}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/72 border border-white/18 text-white text-[12px] font-bold tabular-nums shrink-0">
                          <Play className="w-3 h-3 fill-white text-white" />
                          {(game.plays ?? 0).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="p-3 lg:p-3.5 flex items-center gap-2 mt-auto border-t border-white/[0.08] bg-[#070B14]">
                      <button
                        type="button"
                        onClick={(e) => void handleCopyPrompt(e, game)}
                        className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[12px] lg:text-[12.5px] font-semibold text-[#E2E8F0] transition-colors whitespace-nowrap"
                      >
                        {isCopied ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
                            <span className="text-[#34D399]">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                            <span>
                              Copy<span className="md:hidden lg:inline"> Prompt</span>
                            </span>
                          </>
                        )}
                      </button>
                      {game.websiteUrl && (
                        <a
                          href={game.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-[#E0F2FE] text-[#050914] text-[12px] lg:text-[12.5px] font-bold transition-all whitespace-nowrap shrink-0"
                        >
                          <span>{isAppsMode ? 'Open' : 'Play'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Simple dark leaderboard table — compact single-line rows on mobile */}
        {listGames.length > 0 && (
          <div className="relative rounded-xl sm:rounded-2xl border border-white/[0.1] bg-[#0B1120] overflow-hidden divide-y divide-white/[0.07]">
            {/* Table header strip */}
            <div className="hidden sm:flex items-center gap-4 px-5 py-3 bg-[#0F172A] font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#94A3B8]">
              <span className="w-10 text-center shrink-0">Rank</span>
              <span className="w-16 shrink-0" aria-hidden="true" />
              <span className="flex-1 min-w-0">{isAppsMode ? 'App' : 'Game'}</span>
              <span className="w-[82px] text-right shrink-0">Plays</span>
              <span className="w-[146px] text-right shrink-0">Action</span>
            </div>
            {listGames.map((game, offset) => {
              const rank = isSearching ? offset + 1 : offset + 4;
              const plays = game.plays ?? 0;
              const widthPct = getPlayBarPercent(plays, maxPlays);
              const isCopied = copiedId === game.id;
              const isTopThree = rank <= 3;
              const is3D = isThreeDGame(game);

              return (
                <div
                  key={game.id}
                  onClick={() => onOpenProject(game)}
                  className="group cursor-pointer px-2.5 sm:px-5 py-2 sm:py-3.5 flex flex-nowrap items-center gap-2.5 sm:gap-4 transition-colors hover:bg-white/[0.04]"
                >
                  <span
                    className={`w-6 h-6 sm:w-10 sm:h-8 inline-flex items-center justify-center rounded-md sm:rounded-lg border font-mono text-[10.5px] sm:text-[12.5px] font-extrabold tabular-nums shrink-0 transition-colors ${
                      rank === 1
                        ? 'bg-white border-white text-[#0A0F1D]'
                        : isTopThree
                          ? 'bg-white/[0.14] border-white/25 text-white'
                          : 'bg-white/[0.05] border-white/[0.12] text-[#CBD5E1] group-hover:border-white/25 group-hover:text-white'
                    }`}
                  >
                    {rank}
                  </span>

                  <div className="w-11 h-7 sm:w-16 sm:h-10 rounded-md sm:rounded-lg overflow-hidden bg-[#04060D] border border-white/[0.12] shrink-0">
                    {game.imageUrl && (
                      <img
                        src={game.imageUrl}
                        alt={game.title}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <h3 className="text-[13px] sm:text-[14px] font-bold transition-colors truncate text-white group-hover:text-[#7DD3FC]">
                        {game.title}
                      </h3>
                      {is3D && (
                        <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white/[0.09] border border-white/15 text-[#E2E8F0] text-[9.5px] font-bold tracking-wider shrink-0">
                          <Box className="w-2.5 h-2.5 shrink-0" strokeWidth={2.2} />
                          <span>3D</span>
                        </span>
                      )}
                      <span className="hidden sm:inline-flex px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-[10.5px] font-semibold text-[#CBD5E1] shrink-0">
                        {game.genre ?? game.category}
                      </span>
                    </div>
                    {/* Mobile proportional plays bar directly under title */}
                    <div className="sm:hidden mt-1 w-full h-1 rounded-full bg-white/[0.09] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#1D6BFF] via-[#38BDF8] to-[#7DD3FC] transition-[width] duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <div className="hidden sm:flex items-center gap-3 mt-1">
                      <span className="text-[12px] text-[#94A3B8] truncate">
                        by {game.author}
                      </span>
                      <div className="flex-1 max-w-[240px] h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#1D6BFF] via-[#38BDF8] to-[#7DD3FC] transition-[width] duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:gap-3 ml-auto shrink-0">
                    <span className="inline-flex items-center gap-1 text-[11.5px] sm:text-[13px] font-bold text-white tabular-nums sm:min-w-[74px] justify-end">
                      <Play className="w-2.5 h-2.5 sm:w-3 sm:h-3 fill-[#38BDF8] text-[#38BDF8] shrink-0" />
                      {plays.toLocaleString()}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => void handleCopyPrompt(e, game)}
                      className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-white/[0.14] bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-semibold text-[#E2E8F0] transition-colors whitespace-nowrap"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3 h-3 text-[#34D399]" />
                          <span className="text-[#34D399]">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3 text-[#94A3B8]" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>

                    {game.websiteUrl && (
                      <a
                        href={game.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-[#E0F2FE] text-[#050914] text-[11.5px] font-bold transition-all whitespace-nowrap"
                      >
                        <span>{isAppsMode ? 'Open' : 'Play'}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Bottom "Show more games" controls */}
        {(remainingCount > 0 || canCollapse) && (
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {remainingCount > 0 && (
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + LOAD_STEP)}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#090D16] dark:bg-white hover:bg-[#1E293B] dark:hover:bg-[#E0F2FE] text-white dark:text-[#050914] text-[13.5px] font-bold shadow-[0_10px_28px_-10px_rgba(2,10,34,0.45)] transition-all active:scale-95"
              >
                <span>
                  Show more {isAppsMode ? 'apps' : 'games'} ({Math.min(LOAD_STEP, remainingCount)} of {remainingCount}{' '}
                  left)
                </span>
                <ChevronDown className="w-4 h-4" />
              </button>
            )}

            {canCollapse && (
              <button
                type="button"
                onClick={() => {
                  setVisibleCount(INITIAL_COUNT);
                  document
                    .getElementById('leaderboard-results')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-[#E2E8F0] dark:border-white/[0.15] text-[#0A0F1D] dark:text-white text-[13px] font-semibold transition-colors"
              >
                <ChevronUp className="w-4 h-4" />
                <span>Show top {INITIAL_COUNT}</span>
              </button>
            )}
          </div>
        )}

        {/* Game Suggestions Section at the bottom (hidden during search) */}
        {!isSearching && suggestedGames.length > 0 && (
          <div className="mt-6 pt-6 border-t border-[#E2E8F0] dark:border-white/[0.08]">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#0284C7] dark:text-[#7DD3FC] mb-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isAppsMode ? 'Keep exploring' : 'Keep playing'}</span>
                </span>
                <h2 className={SECTION_HEADING_CLASS}>
                  {isAppsMode ? 'Suggested apps to try' : 'Suggested games to try'}
                </h2>
              </div>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                {isAppsMode
                  ? 'Handpicked across different segments'
                  : 'Handpicked across different genres'}
              </p>
            </div>

            <ProjectCardGrid
              projects={suggestedGames}
              keyPrefix="sug"
              savedIds={savedIds}
              likedIds={likedIds}
              currentUserUid={currentUserUid}
              isSiteOwner={isSiteOwner}
              cardScale={cardScale}
              cardLayout={cardLayout}
              cardDarkOverlay={cardDarkOverlay}
              gridStyle={gridStyle}
              onToggleSave={onToggleSave}
              onToggleLike={onToggleLike}
              onOpen={onOpenProject}
              onUpdateImage={onUpdateImage}
              getAdminRank={getAdminRank}
              onAdminSetRank={onAdminSetRank}
              onAdminEdit={onAdminEdit}
              onAdminDelete={onAdminDelete}
            />
          </div>
        )}
      </SectionContainer>
      </div>
    </section>
  );
}
