import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Gamepad2,
  Layers,
  LayoutGrid,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import type { ShowcaseProject } from '../data/projects';
import type { RankingSlot } from '../lib/admin';
import type { CardLayoutMode } from '../lib/designConfig';
import { useIsMobile } from '../hooks/useIsMobile';
import { ProjectCardGrid, SectionContainer } from './SectionLayout';

type FeaturedTab = 'all' | 'games' | 'apps' | 'websites';

interface FeaturedRankedSectionProps {
  projects: ShowcaseProject[];
  featuredIds?: string[];
  gameFeaturedIds?: string[];
  appFeaturedIds?: string[];
  sectionMode?: 'Game' | 'App';
  savedIds: string[];
  likedIds?: string[];
  currentUserUid?: string | null;
  isSiteOwner?: boolean;
  cardScale?: number;
  cardLayout?: CardLayoutMode;
  cardDarkOverlay?: boolean;
  maxWidthPx?: number;
  paddingXPx?: number;
  gridStyle?: CSSProperties;
  onToggleSave: (id: string) => void;
  onToggleLike?: (id: string) => void;
  onOpenProject: (project: ShowcaseProject) => void;
  onUpdateImage?: (id: string, dataUrl: string | null) => Promise<void>;
  onViewAll: () => void;
  getAdminRank?: (project: ShowcaseProject) => RankingSlot | null;
  onAdminSetRank?: (slot: RankingSlot, projectId: string) => void;
  onAdminEdit?: (project: ShowcaseProject) => void;
  onAdminDelete?: (project: ShowcaseProject) => void;
}

export function FeaturedRankedSection({
  projects,
  featuredIds = [],
  gameFeaturedIds = [],
  appFeaturedIds = [],
  sectionMode = 'Game',
  savedIds,
  likedIds = [],
  currentUserUid,
  isSiteOwner = false,
  cardScale = 1,
  cardLayout = 'standard',
  cardDarkOverlay = false,
  maxWidthPx,
  paddingXPx,
  gridStyle,
  onToggleSave,
  onToggleLike,
  onOpenProject,
  onUpdateImage,
  onViewAll,
  getAdminRank,
  onAdminSetRank,
  onAdminEdit,
  onAdminDelete,
}: FeaturedRankedSectionProps) {
  const [activeTab, setActiveTab] = useState<FeaturedTab>(
    sectionMode === 'App' ? 'websites' : 'games'
  );
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const isMobile = useIsMobile();

  useEffect(() => {
    setActiveTab(sectionMode === 'App' ? 'websites' : 'games');
    setMobileExpanded(false);
  }, [sectionMode]);

  const pool = useMemo(() => {
    const withImages = projects.filter((p) => Boolean(p.imageUrl));
    const applyPins = (list: ShowcaseProject[], pinIds: string[]) => {
      if (pinIds.length === 0) return list;
      const byId = new Map(list.map((p) => [p.id, p]));
      const pinned: ShowcaseProject[] = [];
      const seen = new Set<string>();
      for (const id of pinIds) {
        const hit = byId.get(id);
        if (hit && !seen.has(hit.id)) {
          pinned.push(hit);
          seen.add(hit.id);
        }
      }
      return pinned.length > 0
        ? [...pinned, ...list.filter((p) => !seen.has(p.id))]
        : list;
    };

    const gPins = gameFeaturedIds.length > 0 ? gameFeaturedIds : featuredIds;
    const aPins = appFeaturedIds.length > 0 ? appFeaturedIds : featuredIds;

    if (activeTab === 'games') {
      return applyPins(
        [...withImages]
          .filter((p) => p.category === 'Game')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        gPins
      ).slice(0, 12);
    }

    if (activeTab === 'apps') {
      return applyPins(
        [...withImages]
          .filter((p) => p.category === 'App')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        aPins
      ).slice(0, 12);
    }

    if (activeTab === 'websites') {
      return applyPins(
        [...withImages]
          .filter((p) => p.category === 'Dashboard' || p.category === 'App')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        aPins
      ).slice(0, 12);
    }

    return applyPins(
      [...withImages].sort(
        (a, b) => (b.plays ?? 0) - (a.plays ?? 0) || (b.featured ? 1 : 0) - (a.featured ? 1 : 0)
      ),
      [...gPins, ...aPins]
    ).slice(0, 12);
  }, [projects, activeTab, featuredIds, gameFeaturedIds, appFeaturedIds]);

  const items = isMobile
    ? pool.slice(0, mobileExpanded ? 8 : 4)
    : pool.slice(0, 5);
  const canShowMoreMobile = isMobile && !mobileExpanded && pool.length > 4;

  if (items.length === 0) return null;

  const tabs: Array<{ id: FeaturedTab; label: string; icon?: typeof Gamepad2 }> = [
    { id: 'all', label: 'All' },
    { id: 'games', label: 'Games', icon: Gamepad2 },
    { id: 'apps', label: 'Apps', icon: Layers },
    { id: 'websites', label: 'Websites', icon: LayoutGrid },
  ];

  return (
    <SectionContainer
      id="featured"
      as="section"
      ariaLabelledBy="featured-heading"
      style={{
        maxWidth: maxWidthPx !== undefined ? `${maxWidthPx}px` : undefined,
        paddingLeft: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
        paddingRight: paddingXPx !== undefined ? `${paddingXPx}px` : undefined,
      }}
      className="scroll-mt-16 py-4 md:pt-3 md:pb-6 lg:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-4 mb-3 md:mb-4">
        <h2
          id="featured-heading"
          className="font-display text-[21px] sm:text-[26px] font-extrabold tracking-[-0.03em] text-[#0A0F1D] dark:text-white"
        >
          Featured &amp; Trending
        </h2>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div role="tablist" aria-label="Filter featured builds" className="flex items-center gap-2">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setMobileExpanded(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 border ${
                    isActive
                      ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-[#090D16] dark:border-white'
                      : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15 hover:border-[#94A3B8] dark:hover:border-white/35 hover:text-[#0A0F1D] dark:hover:text-white'
                  }`}
                >
                  {Icon && <Icon className="w-3.5 h-3.5" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex items-center gap-1 pl-2.5 text-[13.5px] font-semibold text-[#0A0F1D] dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#69C8FF] transition-colors whitespace-nowrap shrink-0"
          >
            <span>View all</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <ProjectCardGrid
        projects={items}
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

      {canShowMoreMobile && (
        <div className="mt-3 flex justify-center sm:hidden">
          <button
            type="button"
            onClick={() => setMobileExpanded(true)}
            className="inline-flex items-center justify-center px-6 py-2 rounded-full bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35 text-[#090D16] dark:text-white text-[13px] font-semibold transition-colors shadow-sm"
          >
            Show More
          </button>
        </div>
      )}
    </SectionContainer>
  );
}
