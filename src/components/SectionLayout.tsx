import type { CSSProperties, ReactNode } from 'react';
import type { ShowcaseProject } from '../data/projects';
import type { RankingSlot } from '../lib/admin';
import type { CardLayoutMode } from '../lib/designConfig';
import { ProjectCard } from './ProjectCard';

/**
 * Single source of truth for horizontal side padding, max-width, vertical
 * section rhythm, headings, and responsive card grids across Games, Apps,
 * Featured, Showcase, and Ranking (Leaderboard).
 *
 * Updating any constant or component here automatically updates every section.
 */
export const SECTION_CONTAINER_CLASS =
  'w-full max-w-[1920px] mx-auto px-3 sm:px-4 md:px-5 lg:px-6';

export const SECTION_PADDING_Y_CLASS = 'py-4 md:py-6';

export const SECTION_HEADING_CLASS =
  'font-display text-[20px] sm:text-[24px] font-bold tracking-[-0.025em] leading-tight text-[#0A0F1D] dark:text-white';

export const CARD_GRID_CLASS =
  'grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-4 xl:gap-5 items-stretch';

interface SectionContainerProps {
  id?: string;
  as?: 'section' | 'div';
  ariaLabelledBy?: string;
  style?: CSSProperties;
  className?: string;
  withPaddingY?: boolean;
  children: ReactNode;
}

export function SectionContainer({
  id,
  as = 'div',
  ariaLabelledBy,
  style,
  className = '',
  withPaddingY = false,
  children,
}: SectionContainerProps) {
  const Tag = as;
  const classes = [
    SECTION_CONTAINER_CLASS,
    withPaddingY ? SECTION_PADDING_Y_CLASS : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag id={id} aria-labelledby={ariaLabelledBy} style={style} className={classes}>
      {children}
    </Tag>
  );
}

interface ProjectCardGridProps {
  projects: ShowcaseProject[];
  keyPrefix?: string;
  savedIds: string[];
  likedIds?: string[];
  currentUserUid?: string | null;
  isSiteOwner?: boolean;
  cardScale?: number;
  cardLayout?: CardLayoutMode;
  cardDarkOverlay?: boolean;
  showAiBadge?: boolean;
  aiIconMode?: 'brand' | 'white' | 'black';
  gridStyle?: CSSProperties;
  className?: string;
  onToggleSave: (id: string) => void;
  onToggleLike?: (id: string) => void;
  onOpen: (project: ShowcaseProject) => void;
  onUpdateImage?: (id: string, dataUrl: string | null) => Promise<void>;
  getAdminRank?: (project: ShowcaseProject) => RankingSlot | null;
  onAdminSetRank?: (slot: RankingSlot, projectId: string) => void;
  onAdminEdit?: (project: ShowcaseProject) => void;
  onAdminDelete?: (project: ShowcaseProject) => void;
}

export function ProjectCardGrid({
  projects,
  keyPrefix = '',
  savedIds,
  likedIds = [],
  currentUserUid,
  isSiteOwner = false,
  cardScale = 1,
  cardLayout = 'standard',
  cardDarkOverlay = false,
  showAiBadge = false,
  aiIconMode = 'brand',
  gridStyle,
  className = '',
  onToggleSave,
  onToggleLike,
  onOpen,
  onUpdateImage,
  getAdminRank,
  onAdminSetRank,
  onAdminEdit,
  onAdminDelete,
}: ProjectCardGridProps) {
  const classes = [CARD_GRID_CLASS, className].filter(Boolean).join(' ');

  return (
    <div style={gridStyle} className={classes}>
      {projects.map((project) => {
        const isOwner = Boolean(
          project.isUserSubmitted && currentUserUid && project.ownerId === currentUserUid
        );
        const isLiked = likedIds.includes(project.id);
        return (
          <ProjectCard
            key={keyPrefix ? `${keyPrefix}-${project.id}` : project.id}
            project={project}
            isSaved={savedIds.includes(project.id)}
            isLiked={isLiked}
            likeCount={(project.likes ?? 0) + (isLiked ? 1 : 0)}
            canEditImage={isOwner}
            isSiteOwner={isSiteOwner}
            cardScale={cardScale}
            cardLayout={cardLayout}
            cardDarkOverlay={cardDarkOverlay}
            showAiBadge={showAiBadge}
            aiIconMode={aiIconMode}
            onToggleSave={onToggleSave}
            onToggleLike={onToggleLike}
            onOpen={onOpen}
            onUpdateImage={isOwner ? onUpdateImage : undefined}
            currentAdminRank={isSiteOwner && getAdminRank ? getAdminRank(project) : null}
            onAdminSetRank={isSiteOwner ? onAdminSetRank : undefined}
            onAdminEdit={isSiteOwner ? onAdminEdit : undefined}
            onAdminDelete={isSiteOwner ? onAdminDelete : undefined}
          />
        );
      })}
    </div>
  );
}
