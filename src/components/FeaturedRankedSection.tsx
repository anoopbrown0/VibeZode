import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ShowcaseProject } from '../data/projects';
import { applyRankedSlots, type RankingSlot } from '../lib/admin';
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
    const gPins = gameFeaturedIds.length > 0 ? gameFeaturedIds : featuredIds;
    const aPins = appFeaturedIds.length > 0 ? appFeaturedIds : featuredIds;

    if (activeTab === 'games') {
      return applyRankedSlots(
        [...withImages]
          .filter((p) => p.category === 'Game')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        gPins
      ).slice(0, 12);
    }

    if (activeTab === 'apps') {
      return applyRankedSlots(
        [...withImages]
          .filter((p) => p.category === 'App')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        aPins
      ).slice(0, 12);
    }

    if (activeTab === 'websites') {
      return applyRankedSlots(
        [...withImages]
          .filter((p) => p.category === 'Dashboard' || p.category === 'App')
          .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || a.title.localeCompare(b.title)),
        aPins
      ).slice(0, 12);
    }

    return applyRankedSlots(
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
      <div className="mb-3 md:mb-4">
        <h2
          id="featured-heading"
          className="font-display text-[21px] sm:text-[26px] font-extrabold tracking-[-0.03em] text-[#0A0F1D] dark:text-white"
        >
          Featured Games
        </h2>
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
