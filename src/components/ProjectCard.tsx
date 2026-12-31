import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bookmark,
  ExternalLink,
  Heart,
  ImagePlus,
  Images,
  MoreVertical,
  Pencil,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import type { RankingSlot } from '../lib/admin';
import type { CardLayoutMode } from '../lib/designConfig';
import { processCoverImageFile } from '../lib/imageUpload';
import { useSmartObjectPosition } from '../lib/imageFocus';
import { getProjectPath } from '../lib/slug';
import { ToolEmblem, resolveAiToolsFromModel } from './AiToolEmblem';
import { ProceduralVisual } from './ProceduralVisual';

interface ProjectCardProps {
  project: ShowcaseProject;
  isSaved: boolean;
  isLiked?: boolean;
  likeCount?: number;
  canEditImage?: boolean;
  isSiteOwner?: boolean;
  cardScale?: number;
  cardLayout?: CardLayoutMode;
  cardDarkOverlay?: boolean;
  showAiBadge?: boolean;
  aiIconMode?: 'brand' | 'white' | 'black';
  onToggleSave: (id: string) => void;
  onToggleLike?: (id: string) => void;
  onOpen: (project: ShowcaseProject) => void;
  onUpdateImage?: (id: string, dataUrl: string | null) => Promise<void>;
  currentAdminRank?: RankingSlot | null;
  onAdminSetRank?: (slot: RankingSlot, projectId: string) => void;
  onAdminEdit?: (project: ShowcaseProject) => void;
  onAdminDelete?: (project: ShowcaseProject) => void;
}

export function formatCompactCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return value.toLocaleString();
}

export function ProjectCard({
  project,
  isSaved,
  isLiked = false,
  likeCount,
  canEditImage = false,
  isSiteOwner = false,
  cardScale = 1,
  cardLayout = 'standard',
  cardDarkOverlay = false,
  showAiBadge = false,
  aiIconMode = 'brand',
  onToggleSave,
  onToggleLike,
  onOpen,
  onUpdateImage,
  currentAdminRank = null,
  onAdminSetRank,
  onAdminEdit,
  onAdminDelete,
}: ProjectCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const desktopDropdownRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; right: number; openUp: boolean } | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setUploadError('');
  }, [project.imageUrl]);

  useEffect(() => {
    if (!menuOpen) {
      setDropdownPos(null);
      return;
    }
    const updatePosition = () => {
      if (!menuBtnRef.current) return;
      const rect = menuBtnRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < 290 && rect.top > 240;
      setDropdownPos({
        top: openUp ? rect.top - 6 : rect.bottom + 6,
        right: Math.max(8, window.innerWidth - rect.right),
        openUp,
      });
    };
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        (!menuRef.current || !menuRef.current.contains(target)) &&
        (!desktopDropdownRef.current || !desktopDropdownRef.current.contains(target)) &&
        (!sheetRef.current || !sheetRef.current.contains(target))
      ) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const handleScrollOrResize = () => setMenuOpen(false);
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [menuOpen]);

  const handleCardImageSelected = async (file: File | null | undefined) => {
    if (!file || !onUpdateImage) return;
    setUploadingImage(true);
    setUploadError('');
    try {
      const dataUrl = await processCoverImageFile(file);
      await onUpdateImage(project.id, dataUrl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setUploadError(
        msg && !msg.startsWith('{')
          ? msg
          : 'Could not update image. Make sure you are signed in as the owner.'
      );
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const isGame = project.category === 'Game';
  const isPlayable = !isGame || Boolean(project.websiteUrl?.trim()) || Boolean(project.demoKey);
  const actionLabel = isGame ? 'Play' : 'Open App';
  const totalLikes =
    typeof likeCount === 'number'
      ? likeCount
      : (project.likes ?? 0) + (isLiked ? 1 : 0);
  const mediaCount = project.media?.length ?? 0;
  const aiTools = showAiBadge ? resolveAiToolsFromModel(project.model) : [];

  const isFullBleed = cardLayout === 'full-bleed';
  const useDarkContent = isFullBleed || cardDarkOverlay;
  const smartObjectPosition = useSmartObjectPosition(project.imageUrl);

  return (
    <article
      onClick={() => onOpen(project)}
      style={cardScale !== 1 ? { transformOrigin: 'top center', fontSize: `${Math.round(cardScale * 100)}%` } : undefined}
      className={`@container group relative h-full cursor-pointer flex flex-col min-w-0 rounded-xl sm:rounded-2xl border overflow-visible transition-all duration-200 ${
        menuOpen ? 'z-50' : 'hover:-translate-y-0.5'
      } ${
        isFullBleed
          ? 'aspect-[16/10] bg-[#070D1A] border-white/[0.14] shadow-[0_6px_22px_-12px_rgba(2,6,23,0.45)] hover:shadow-[0_18px_36px_-14px_rgba(2,6,23,0.75)] hover:border-white/[0.3]'
          : cardDarkOverlay
            ? 'bg-[#070D1A] border-white/[0.12] shadow-[0_6px_20px_-14px_rgba(2,6,23,0.5)] hover:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.8)] hover:border-white/[0.25]'
            : 'border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_12px_28px_-14px_rgba(15,23,42,0.22)] dark:hover:shadow-[0_16px_32px_-16px_rgba(0,0,0,0.8)] hover:border-[#CBD5E1] dark:hover:border-white/[0.2]'
      }`}
    >
      <div
        className={
          isFullBleed
            ? 'absolute inset-0 rounded-[11px] sm:rounded-[15px] overflow-hidden bg-[#070D1A]'
            : 'relative aspect-[16/10] w-full shrink-0 rounded-t-[11px] sm:rounded-t-[15px] overflow-hidden bg-[#F1F5F9] dark:bg-[#0F172A] border-b border-black/[0.05] dark:border-white/[0.06]'
        }
      >
        {project.imageUrl && !imgFailed ? (
          <img
            src={project.imageUrl}
            srcSet={project.imageSrcSet}
            sizes={project.imageSrcSet ? '(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px' : undefined}
            alt={project.imageAlt ?? project.title}
            width={800}
            height={500}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            style={{ objectPosition: smartObjectPosition }}
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        ) : (
          <ProceduralVisual
            variant={project.proceduralVariant ?? 'monolith-grid'}
            className="transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
        )}

        {/* Full-bleed gradient scrim so overlaid title and action icons stay razor-sharp */}
        {isFullBleed && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-0 transition-opacity duration-200 ${
              cardDarkOverlay
                ? 'bg-gradient-to-t from-[#02050B]/94 via-[#050A18]/48 to-transparent'
                : 'bg-gradient-to-t from-[#040917]/84 via-[#040917]/22 to-transparent'
            }`}
          />
        )}

        {/* Subtle desktop hover scrim + prominent centered Play / Open App / Coming soon pill */}
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-0 bg-[#040917]/42 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-200"
        />
        <div
          className={`hidden lg:flex pointer-events-none absolute inset-0 items-center justify-center opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-200 translate-y-1 group-hover:translate-y-0 ${
            isFullBleed ? 'pb-8' : ''
          }`}
        >
          {!isPlayable ? (
            <span className="pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#090D16]/88 border border-white/25 text-[#FDE68A] text-[12.5px] font-bold shadow-[0_10px_28px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md whitespace-nowrap">
              Coming soon
            </span>
          ) : project.websiteUrl ? (
            <a
              href={project.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              aria-label={`${actionLabel} ${project.title}`}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12.5px] font-bold shadow-[0_10px_28px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md transition-transform active:scale-95 hover:scale-105 whitespace-nowrap ${
                isGame
                  ? 'bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] text-[#110C02]'
                  : 'bg-white text-[#090D16] hover:bg-[#E0F2FE]'
              }`}
            >
              {isGame ? (
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              ) : (
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{actionLabel}</span>
            </a>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpen(project);
              }}
              aria-label={`${actionLabel} ${project.title}`}
              className={`pointer-events-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12.5px] font-bold shadow-[0_10px_28px_-8px_rgba(0,0,0,0.75)] backdrop-blur-md transition-transform active:scale-95 hover:scale-105 whitespace-nowrap ${
                isGame
                  ? 'bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] text-[#110C02]'
                  : 'bg-white text-[#090D16] hover:bg-[#E0F2FE]'
              }`}
            >
              {isGame ? (
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              ) : (
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{actionLabel}</span>
            </button>
          )}
        </div>

        {/* Always-visible Coming soon badge on unplayable games */}
        {!isPlayable && (
          <span
            className={`pointer-events-none absolute z-10 inline-flex items-center px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-full bg-[#090D16]/85 backdrop-blur-md border border-[#FDE68A]/35 text-[#FDE68A] text-[10px] sm:text-[10.5px] font-bold tracking-wide shadow-[0_4px_14px_rgba(0,0,0,0.5)] whitespace-nowrap ${
              isFullBleed
                ? mediaCount > 1
                  ? 'top-2 left-12'
                  : 'top-2 left-2'
                : 'bottom-2 left-2'
            }`}
          >
            Coming soon
          </span>
        )}

        {/* Media gallery count pill */}
        {mediaCount > 1 && !isFullBleed && (
          <span className="absolute bottom-2 right-2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-white text-[10px] font-semibold border border-white/15 tabular-nums">
            <Images className="w-2.5 h-2.5" />
            {mediaCount}
          </span>
        )}
        {mediaCount > 1 && isFullBleed && (
          <span className="absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/55 backdrop-blur-md text-white text-[10px] font-semibold border border-white/15 tabular-nums">
            <Images className="w-2.5 h-2.5" />
            {mediaCount}
          </span>
        )}

        {/* Distinct AI tool emblems kept on media corner so card footer stays strictly single-line */}
        {aiTools.length > 0 && (
          <div
            className={`absolute top-2 z-10 inline-flex flex-wrap items-center gap-1 max-w-[calc(100%-4.5rem)] ${
              canEditImage && onUpdateImage
                ? mediaCount > 1 && isFullBleed
                  ? 'left-[4.5rem]'
                  : 'left-10'
                : mediaCount > 1 && isFullBleed
                  ? 'left-11'
                  : 'left-2'
            }`}
            title={project.model}
            aria-label={`Built with ${aiTools.map((t) => t.name).join(', ')}`}
          >
            {aiTools.map((tool) => {
              const borderAccent =
                tool.id === 'claude'
                  ? 'border-[#F2A081]/55 bg-[#24130D]/78'
                  : tool.id === 'gemini'
                    ? 'border-[#A78BFA]/60 bg-[#171130]/78'
                    : tool.id === 'chatgpt'
                      ? 'border-[#6EE7B7]/55 bg-[#08241C]/78'
                      : tool.id === 'cursor'
                        ? 'border-[#CBD5E1]/55 bg-[#0F172A]/82'
                        : 'border-white/20 bg-black/50';
              return (
                <span
                  key={tool.id}
                  title={tool.name}
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-md backdrop-blur-md border shadow-[0_2px_8px_rgba(0,0,0,0.35)] ${borderAccent}`}
                >
                  <ToolEmblem
                    id={tool.id}
                    colorMode={aiIconMode === 'black' ? 'white' : aiIconMode}
                    className="w-3.5 h-3.5 shrink-0"
                  />
                </span>
              );
            })}
          </div>
        )}

        {canEditImage && onUpdateImage && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
              onChange={(e) => void handleCardImageSelected(e.target.files?.[0])}
              className="sr-only"
            />
            <button
              type="button"
              disabled={uploadingImage}
              title={project.imageUrl ? 'Replace cover image' : 'Add cover image'}
              aria-label={project.imageUrl ? `Replace ${project.title} image` : `Add ${project.title} image`}
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              className={`absolute top-2 z-10 w-7 h-7 rounded-lg flex items-center justify-center bg-black/45 hover:bg-black/70 text-white backdrop-blur-md transition-colors disabled:opacity-50 ${
                mediaCount > 1 && isFullBleed ? 'left-11' : 'left-2'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>

      {/* Top-right controls placed outside overflow-hidden frame so admin menu is never clipped */}
      <div className="absolute top-2 right-2 z-20 flex items-center gap-1">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleSave(project.id);
          }}
          aria-label={isSaved ? `Remove ${project.title} from saved` : `Save ${project.title}`}
          aria-pressed={isSaved}
          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center backdrop-blur-md transition-colors ${
            isSaved
              ? 'bg-[#090D16]/88 text-[#FBBF24] border border-[#FBBF24]/40'
              : 'bg-black/35 hover:bg-black/60 text-white border border-white/15'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
        </button>

        {isSiteOwner && (onAdminSetRank || onAdminEdit || onAdminDelete) && (
          <div ref={menuRef} className="relative">
            <button
              ref={menuBtnRef}
              type="button"
              aria-label={`Manage ${project.title}`}
              aria-expanded={menuOpen}
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpen((prev) => !prev);
              }}
              className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center bg-black/60 hover:bg-black/85 active:scale-95 text-white border border-white/25 backdrop-blur-md transition-all"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Desktop & tablet portaled dropdown so it always renders cleanly above all lower cards */}
      {isSiteOwner && menuOpen && dropdownPos && typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={desktopDropdownRef}
            role="menu"
            style={{
              position: 'fixed',
              right: `${dropdownPos.right}px`,
              top: dropdownPos.openUp ? undefined : `${dropdownPos.top}px`,
              bottom: dropdownPos.openUp ? `${window.innerHeight - dropdownPos.top}px` : undefined,
            }}
            onClick={(e) => e.stopPropagation()}
            className="hidden md:block z-[80] w-44 rounded-xl bg-[#0B1221]/98 backdrop-blur-xl border border-white/18 shadow-[0_22px_50px_-10px_rgba(0,0,0,0.9)] py-1.5 text-[12.5px] font-medium text-white"
          >
            {onAdminSetRank && (
              <>
                <div className="px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#94A3B8]">
                  {isGame ? 'Game Position' : 'App Position'}
                </div>
                <div className="grid grid-cols-5 gap-1 px-2 py-1">
                  {([1, 2, 3, 4, 5] as RankingSlot[]).map((slot) => {
                    const isActive = currentAdminRank === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        role="menuitem"
                        aria-label={`Set position ${slot}`}
                        onClick={() => {
                          setMenuOpen(false);
                          onAdminSetRank(slot, project.id);
                        }}
                        className={`h-8 rounded-lg flex items-center justify-center font-bold tabular-nums text-[13px] transition-colors border ${
                          isActive
                            ? 'bg-[#F5C542] text-[#110C02] border-[#FDE68A]'
                            : 'bg-white/[0.06] text-white border-white/12 hover:bg-white/[0.16]'
                        }`}
                      >
                        {slot}
                      </button>
                    );
                  })}
                </div>
                <div className="my-1 border-t border-white/10" />
              </>
            )}
            {onAdminEdit && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onAdminEdit(project);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left hover:bg-white/10 transition-colors"
              >
                <Pencil className="w-3.5 h-3.5 text-[#7DD3FC] shrink-0" />
                <span>Edit details</span>
              </button>
            )}
            {onAdminDelete && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onAdminDelete(project);
                }}
                className="w-full flex items-center gap-2 px-3 py-1.5 text-left text-rose-300 hover:bg-rose-500/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Delete {isGame ? 'game' : 'app'}</span>
              </button>
            )}
          </div>,
          document.body
        )}

      {/* Mobile bottom-sheet action menu (portal so never clipped by grids or card bounds) */}
      {isSiteOwner && menuOpen && typeof document !== 'undefined' &&
        createPortal(
          <div
            className="md:hidden fixed inset-0 z-[80] flex items-end justify-center bg-black/65 backdrop-blur-sm p-3"
            role="dialog"
            aria-modal="true"
            aria-label={`Manage ${project.title}`}
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen(false);
            }}
          >
            <div
              ref={sheetRef}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl bg-[#0B1221] border border-white/18 text-white shadow-[0_-12px_40px_rgba(0,0,0,0.75)] overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
                <span className="font-display text-[14.5px] font-bold truncate">
                  {project.title}
                </span>
                <button
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label="Close card actions"
                  className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-2.5 space-y-2 text-[14px] font-medium">
                {onAdminSetRank && (
                  <>
                    <div className="px-2 pt-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#94A3B8]">
                      {isGame ? 'Game Position' : 'App Position'}
                    </div>
                    <div className="grid grid-cols-5 gap-2 px-1">
                      {([1, 2, 3, 4, 5] as RankingSlot[]).map((slot) => {
                        const isActive = currentAdminRank === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            aria-label={`Set position ${slot}`}
                            onClick={() => {
                              setMenuOpen(false);
                              onAdminSetRank(slot, project.id);
                            }}
                            className={`h-11 rounded-xl flex items-center justify-center font-bold tabular-nums text-[15px] transition-colors border ${
                              isActive
                                ? 'bg-[#F5C542] text-[#110C02] border-[#FDE68A]'
                                : 'bg-white/[0.07] text-white border-white/14 active:bg-white/20'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                    <div className="my-1 border-t border-white/10" />
                  </>
                )}
                {onAdminEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onAdminEdit(project);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left hover:bg-white/10 active:bg-white/15 transition-colors"
                  >
                    <Pencil className="w-4 h-4 text-[#7DD3FC] shrink-0" />
                    <span>Edit details</span>
                  </button>
                )}
                {onAdminDelete && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onAdminDelete(project);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left text-rose-300 hover:bg-rose-500/20 active:bg-rose-500/25 transition-colors"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Delete {isGame ? 'game' : 'app'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Card face: title on the left (up to 2 lines) aligned on the same row as single-line play & like stats on the right */}
      <div
        className={`relative z-10 flex flex-col justify-center gap-1 min-w-0 overflow-hidden px-2 py-2 sm:px-3 sm:py-2.5 lg:px-3.5 lg:py-3 ${
          isFullBleed ? 'mt-auto' : 'flex-1'
        }`}
      >
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 min-w-0">
          <h3
            className={`font-display text-[11.5px] sm:text-[13.5px] font-bold tracking-[-0.02em] leading-[1.2] sm:leading-snug transition-colors line-clamp-2 break-words min-w-0 flex-1 ${
              useDarkContent
                ? 'text-white group-hover:text-[#FDE68A] drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)]'
                : 'text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24]'
            }`}
          >
            <a
              href={getProjectPath(project)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
                  e.stopPropagation();
                  return;
                }
                e.preventDefault();
                e.stopPropagation();
                onOpen(project);
              }}
              className="focus:outline-none focus-visible:underline"
            >
              {project.title}
            </a>
          </h3>

          <div
            className={`flex items-center justify-end gap-1 sm:gap-2 shrink-0 whitespace-nowrap text-[10.5px] sm:text-[12px] tabular-nums ${
              useDarkContent
                ? 'text-white/90'
                : 'text-[#64748B] dark:text-[#94A3B8]'
            }`}
          >
            <span
              className="inline-flex items-center gap-0.5 sm:gap-1 shrink-0"
              aria-label={`${(project.plays ?? 0).toLocaleString()} plays`}
            >
              <Play
                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 fill-current shrink-0 ${
                  useDarkContent ? 'opacity-90 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]' : 'opacity-85'
                }`}
                aria-hidden="true"
              />
              <span className={`font-semibold ${useDarkContent ? 'drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]' : ''}`}>
                {formatCompactCount(project.plays ?? 0)}
              </span>
            </span>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLike?.(project.id);
              }}
              aria-label={isLiked ? `Unlike ${project.title}` : `Like ${project.title}`}
              aria-pressed={isLiked}
              className={`inline-flex items-center gap-0.5 sm:gap-1 rounded-full px-1 py-0.5 -mr-0.5 sm:px-1.5 sm:-mr-1 shrink-0 transition-colors ${
                isLiked
                  ? useDarkContent
                    ? 'text-rose-300 bg-rose-500/25'
                    : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15'
                  : useDarkContent
                    ? 'hover:text-rose-300 hover:bg-white/10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]'
                    : 'hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50/70 dark:hover:bg-rose-500/10'
              }`}
            >
              <Heart
                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${isLiked ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
              <span className="font-semibold">
                {formatCompactCount(totalLikes)}
              </span>
            </button>
          </div>
        </div>

        {uploadError && (
          <p className="text-[11px] text-rose-400" role="alert">
            {uploadError}
          </p>
        )}
      </div>
    </article>
  );
}
