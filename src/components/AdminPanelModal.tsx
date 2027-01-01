import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  EyeOff,
  FileText,
  Gamepad2,
  ImagePlus,
  LayoutGrid,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Tablet,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { countPromptWords, type ProjectCategory, type ShowcaseProject } from '../data/projects';
import { useIsMobile } from '../hooks/useIsMobile';
import {
  isOwnerUser,
  isValidBannerHttpUrl,
  OWNER_EMAIL,
  type CatalogOverrideDoc,
  type CatalogOverridePatch,
  type FeaturedPlacements,
  type FeaturedSlotValues,
} from '../lib/admin';
import {
  cloneConfig,
  DEFAULT_DESIGN_CONFIG,
  type DeviceBreakpoint,
  type DeviceLayoutConfig,
  type SiteDesignConfig,
} from '../lib/designConfig';
import { processCoverImageFile } from '../lib/imageUpload';
import {
  resolveCoverFromMedia,
  sanitizeMediaList,
  type ProjectMediaItem,
} from '../lib/media';
import {
  isValidWebsiteUrl,
  normalizeWebsiteUrl,
} from '../lib/submissions';
import { AdminImportTab } from './AdminImportTab';
import { MediaManager } from './MediaManager';
import type { SubmitProjectPayload } from './SubmitPromptModal';

const BlogAdminTab = lazy(() =>
  import('./BlogAdminTab').then((m) => ({ default: m.BlogAdminTab }))
);

type AdminTab = 'featured' | 'manage' | 'add' | 'import' | 'blog' | 'settings';

interface AdminPanelModalProps {
  isOpen: boolean;
  user: User | null;
  projects: ShowcaseProject[];
  rawProjects: ShowcaseProject[];
  overrides: Record<string, CatalogOverrideDoc>;
  featured: FeaturedPlacements;
  designConfig?: SiteDesignConfig;
  initialProjectId?: string | null;
  initialTab?: AdminTab;
  onClose: () => void;
  onSaveFeatured: (slots: FeaturedSlotValues) => Promise<void>;
  onSaveOverride: (projectId: string, patch: CatalogOverridePatch) => Promise<void>;
  onResetOverride: (projectId: string) => Promise<void>;
  onDeleteSubmission: (projectId: string) => Promise<void>;
  onRequestDelete?: (project: ShowcaseProject) => void;
  onCreateEntry: (payload: SubmitProjectPayload) => Promise<void>;
  onSaveLayoutSettings?: (nextConfig: SiteDesignConfig) => Promise<void>;
  onOpenCustomizer?: () => void;
}

const CATEGORIES: ProjectCategory[] = ['Game', 'App', 'Dashboard'];

export function AdminPanelModal({
  isOpen,
  user,
  projects,
  rawProjects,
  overrides,
  featured,
  designConfig,
  initialProjectId = null,
  initialTab = 'featured',
  onClose,
  onSaveFeatured,
  onSaveOverride,
  onResetOverride,
  onDeleteSubmission,
  onRequestDelete,
  onCreateEntry,
  onSaveLayoutSettings,
  onOpenCustomizer,
}: AdminPanelModalProps) {
  const isMobile = useIsMobile();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [rankCategory, setRankCategory] = useState<'Game' | 'App'>('Game');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Ranking slots state (1–5 for Games, 1–5 for Apps)
  const [gameSlots, setGameSlots] = useState<[string, string, string, string, string]>([
    featured.slot1Id,
    featured.slot2Id,
    featured.slot3Id,
    featured.slot4Id,
    featured.slot5Id,
  ]);
  const [appSlots, setAppSlots] = useState<[string, string, string, string, string]>([
    featured.appSlot1Id,
    featured.appSlot2Id,
    featured.appSlot3Id,
    featured.appSlot4Id,
    featured.appSlot5Id,
  ]);
  const [featuredSearch, setFeaturedSearch] = useState('');

  // Manage / edit state
  const [manageSearch, setManageSearch] = useState('');
  const [editingId, setEditingId] = useState<string>(initialProjectId ?? '');
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<ProjectCategory>('Game');
  const [editGenre, setEditGenre] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const [editWebsiteUrl, setEditWebsiteUrl] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editCoverData, setEditCoverData] = useState<string>('');
  const [editMedia, setEditMedia] = useState<ProjectMediaItem[]>([]);
  const [editHidden, setEditHidden] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const bannerFileRef = useRef<HTMLInputElement | null>(null);

  // Add new entry state
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState<ProjectCategory>('Game');
  const [newGenre, setNewGenre] = useState('');
  const [newAuthor, setNewAuthor] = useState('');
  const [newWebsiteUrl, setNewWebsiteUrl] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newPrompt, setNewPrompt] = useState('');
  const [newMedia, setNewMedia] = useState<ProjectMediaItem[]>([]);

  const genreSuggestions = useMemo(() => {
    const set = new Set<string>(['Superhero', 'Indian Games', 'Action', 'Arcade', 'Racing', 'Shooter', 'Puzzle', 'Sports', 'Adventure', 'Fighting', 'Simulation', 'Parkour', 'Sandbox', 'Driving']);
    for (const p of projects) {
      if (p.genre?.trim()) set.add(p.genre.trim());
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [projects]);
  const [settingsDevice, setSettingsDevice] = useState<DeviceBreakpoint>('desktop');
  const [settingsDraft, setSettingsDraft] = useState<SiteDesignConfig>(() =>
    cloneConfig(designConfig ?? DEFAULT_DESIGN_CONFIG)
  );

  useEffect(() => {
    if (!isOpen) return;
    setTab(isMobile ? 'import' : initialTab);
    setStatusMessage('');
    setErrorMessage('');
    setSettingsDraft(cloneConfig(designConfig ?? DEFAULT_DESIGN_CONFIG));
    setGameSlots([
      featured.slot1Id,
      featured.slot2Id,
      featured.slot3Id,
      featured.slot4Id,
      featured.slot5Id,
    ]);
    setAppSlots([
      featured.appSlot1Id,
      featured.appSlot2Id,
      featured.appSlot3Id,
      featured.appSlot4Id,
      featured.appSlot5Id,
    ]);
    if (initialProjectId) {
      setEditingId(initialProjectId);
    }
  }, [
    isOpen,
    isMobile,
    initialTab,
    initialProjectId,
    featured.slot1Id,
    featured.slot2Id,
    featured.slot3Id,
    featured.slot4Id,
    featured.slot5Id,
    featured.appSlot1Id,
    featured.appSlot2Id,
    featured.appSlot3Id,
    featured.appSlot4Id,
    featured.appSlot5Id,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const editingTarget = useMemo(() => {
    if (!editingId) return null;
    return (
      rawProjects.find((p) => p.id === editingId) ??
      projects.find((p) => p.id === editingId) ??
      null
    );
  }, [editingId, rawProjects, projects]);

  useEffect(() => {
    if (!editingTarget) return;
    const ov = overrides[editingTarget.id];
    setEditTitle(ov?.title ?? editingTarget.title);
    setEditCategory(ov?.category ?? editingTarget.category);
    setEditGenre(ov?.genre ?? editingTarget.genre ?? '');
    setEditAuthor(ov?.authorName ?? editingTarget.author);
    setEditSummary(ov?.summary ?? editingTarget.summary);
    setEditPrompt(ov?.prompt ?? editingTarget.prompt);
    setEditWebsiteUrl(ov?.websiteUrl ?? editingTarget.websiteUrl ?? '');
    const coverData =
      ov?.coverImageData ??
      (editingTarget.imageUrl?.startsWith('data:image/') ? editingTarget.imageUrl : '');
    const httpImg =
      ov?.imageUrl ?? (editingTarget.imageUrl?.startsWith('http') ? editingTarget.imageUrl : '');
    setEditImageUrl(httpImg);
    setEditCoverData(coverData);
    const existingMedia = sanitizeMediaList(ov?.media ?? editingTarget.media);
    if (existingMedia.length > 0) {
      setEditMedia(existingMedia);
    } else if (coverData || httpImg) {
      setEditMedia([
        {
          id: `cover_${editingTarget.id}`,
          type: 'image',
          url: coverData || httpImg,
          alt: editingTarget.title,
          isCover: true,
        },
      ]);
    } else {
      setEditMedia([]);
    }
    setEditHidden(Boolean(ov?.hidden));
  }, [editingTarget, overrides]);

  const filteredForFeatured = useMemo(() => {
    const q = featuredSearch.trim().toLowerCase();
    const byCategory = projects.filter((p) =>
      rankCategory === 'Game'
        ? p.category === 'Game'
        : p.category === 'App' || p.category === 'Dashboard'
    );
    const list = q
      ? byCategory.filter((p) =>
          `${p.title} ${p.author} ${p.category} ${p.genre ?? ''} ${p.id}`.toLowerCase().includes(q)
        )
      : byCategory;
    return list.slice(0, 100);
  }, [projects, featuredSearch, rankCategory]);

  const filteredForManage = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    const source = rawProjects;
    const list = q
      ? source.filter((p) =>
          `${p.title} ${p.author} ${p.category} ${p.genre ?? ''} ${p.id}`.toLowerCase().includes(q)
        )
      : source;
    return list.slice(0, 60);
  }, [rawProjects, manageSearch]);

  // Strict security gate: never render anything unless verified owner email matches
  if (!isOpen || !isOwnerUser(user)) return null;

  const flashSuccess = (msg: string) => {
    setErrorMessage('');
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage((cur) => (cur === msg ? '' : cur)), 3200);
  };

  const handleSaveFeaturedSubmit = async () => {
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      await onSaveFeatured({
        slot1Id: gameSlots[0],
        slot2Id: gameSlots[1],
        slot3Id: gameSlots[2],
        slot4Id: gameSlots[3],
        slot5Id: gameSlots[4],
        appSlot1Id: appSlots[0],
        appSlot2Id: appSlots[1],
        appSlot3Id: appSlots[2],
        appSlot4Id: appSlots[3],
        appSlot5Id: appSlots[4],
      });
      flashSuccess('Game & App rankings #1–#5 saved. Real play & like totals remain unchanged.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to save rankings.');
    } finally {
      setBusy(false);
    }
  };

  const setRankSlot = (kind: 'Game' | 'App', index: number, nextId: string) => {
    const updateTuple = (prev: [string, string, string, string, string]) => {
      const next = [...prev] as [string, string, string, string, string];
      if (nextId) {
        for (let i = 0; i < 5; i++) {
          if (i !== index && next[i] === nextId) {
            next[i] = '';
          }
        }
      }
      next[index] = nextId;
      return next;
    };
    if (kind === 'Game') setGameSlots(updateTuple);
    else setAppSlots(updateTuple);
  };

  const handleUploadEditBanner = async (file: File | undefined) => {
    if (!file) return;
    setUploadBusy(true);
    setErrorMessage('');
    try {
      const dataUrl = await processCoverImageFile(file);
      setEditCoverData(dataUrl);
      setEditImageUrl('');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setUploadBusy(false);
      if (bannerFileRef.current) bannerFileRef.current.value = '';
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTarget) return;
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const cleanedMedia = sanitizeMediaList(editMedia);
      const coverFromMedia = resolveCoverFromMedia(cleanedMedia);
      const promptTrimmed = editPrompt.trim();
      const patch: CatalogOverridePatch = {
        title: editTitle.trim(),
        category: editCategory,
        summary: editSummary.trim(),
        prompt: promptTrimmed,
        promptWords: Math.max(1, countPromptWords(promptTrimmed)),
        authorName: editAuthor.trim(),
        hidden: editHidden,
      };
      if (editGenre.trim()) patch.genre = editGenre.trim();
      if (editWebsiteUrl.trim()) {
        const normalized = normalizeWebsiteUrl(editWebsiteUrl);
        if (!isValidWebsiteUrl(normalized)) {
          throw new Error('Please enter a valid http:// or https:// live URL.');
        }
        patch.websiteUrl = normalized;
      }
      if (cleanedMedia.length > 0) {
        patch.media = cleanedMedia;
      }
      if (editCoverData) {
        patch.coverImageData = editCoverData;
      } else if (coverFromMedia?.startsWith('data:image/')) {
        patch.coverImageData = coverFromMedia;
      } else if (editImageUrl.trim()) {
        if (!isValidBannerHttpUrl(editImageUrl)) {
          throw new Error('Banner URL must start with http:// or https://.');
        }
        patch.imageUrl = editImageUrl.trim();
      } else if (coverFromMedia && isValidBannerHttpUrl(coverFromMedia)) {
        patch.imageUrl = coverFromMedia;
      }
      await onSaveOverride(editingTarget.id, patch);
      flashSuccess(`Saved updates for "${editTitle.trim()}".`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not save entry changes.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetEdit = async () => {
    if (!editingTarget) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await onResetOverride(editingTarget.id);
      flashSuccess(`Reset "${editingTarget.title}" back to its default catalog data.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not reset override.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMessage('');
    setStatusMessage('');
    try {
      const title = newTitle.trim();
      const summary = newSummary.trim();
      const prompt = newPrompt.trim();
      const authorName = newAuthor.trim() || user?.displayName || 'Owner';
      const normalizedUrl = normalizeWebsiteUrl(newWebsiteUrl);
      if (title.length < 2 || title.length > 80) {
        throw new Error('Title must be between 2 and 80 characters.');
      }
      if (!isValidWebsiteUrl(normalizedUrl)) {
        throw new Error('Please enter a valid live http:// or https:// URL.');
      }
      if (summary.length < 10 || summary.length > 240) {
        throw new Error('Summary must be between 10 and 240 characters.');
      }
      const promptWords = countPromptWords(prompt);
      if (promptWords < 1) {
        throw new Error('Please enter a prompt.');
      }
      const cleanedMedia = sanitizeMediaList(newMedia);
      const coverUrl = resolveCoverFromMedia(cleanedMedia);
      await onCreateEntry({
        title,
        category: newCategory,
        genre: newGenre.trim() || undefined,
        summary,
        prompt,
        promptWords,
        websiteUrl: normalizedUrl,
        authorName: authorName.slice(0, 60),
        coverImageData: coverUrl?.startsWith('data:image/') ? coverUrl : undefined,
        media: cleanedMedia.length > 0 ? cleanedMedia : undefined,
      });
      setNewTitle('');
      setNewGenre('');
      setNewWebsiteUrl('');
      setNewSummary('');
      setNewPrompt('');
      setNewMedia([]);
      setNewAuthor('');
      flashSuccess(`Published "${title}" to the live catalog.`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Could not create entry.');
    } finally {
      setBusy(false);
    }
  };

  const slotPreview = (id: string) => projects.find((p) => p.id === id) ?? null;
  const activePreviewUrl = editCoverData || editImageUrl || editingTarget?.imageUrl || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-admin-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#081020] text-white shadow-[0_36px_96px_-20px_rgba(0,0,0,0.9)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-4 border-b border-white/10 bg-[#050B18]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#1D6BFF]/20 border border-[#38BDF8]/40 text-[#7DD3FC] shrink-0">
              <ShieldCheck className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h2
                id="owner-admin-title"
                className="font-display text-lg sm:text-xl font-bold tracking-[-0.02em] truncate"
              >
                {isMobile ? 'Add from Link' : 'Owner Controls'}
              </h2>
              <p className="text-[12px] text-[#94A3B8] truncate">
                {isMobile
                  ? 'Upload a game link or website URL to add to the library'
                  : `Verified session: ${OWNER_EMAIL}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner controls"
            className="p-2 rounded-xl text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs (desktop & tablet only; mobile is simplified to link/website upload) */}
        {!isMobile && (
          <div className="flex items-center gap-2 px-5 sm:px-7 py-3 border-b border-white/10 bg-[#060E1D] overflow-x-auto no-scrollbar">
            {[
              { id: 'import' as AdminTab, label: 'Import Link', icon: Wand2 },
              { id: 'featured' as AdminTab, label: 'Rankings 1–5', icon: Sparkles },
              { id: 'manage' as AdminTab, label: 'Edit & Banners', icon: ImagePlus },
              { id: 'add' as AdminTab, label: 'Add Entry', icon: Plus },
              { id: 'blog' as AdminTab, label: 'Blog', icon: FileText },
              { id: 'settings' as AdminTab, label: 'Settings', icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setErrorMessage('');
                    setStatusMessage('');
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#060E1D]'
                      : 'bg-white/[0.06] text-[#CBD5E1] hover:bg-white/[0.12] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {onOpenCustomizer && (
              <button
                type="button"
                onClick={onOpenCustomizer}
                className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-full text-[13px] font-semibold bg-[#38BDF8]/18 hover:bg-[#38BDF8]/28 border border-[#7DD3FC]/35 text-[#BAE6FD] transition-colors whitespace-nowrap shrink-0"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Live Customizer</span>
              </button>
            )}
          </div>
        )}

        {/* Feedback */}
        {(statusMessage || errorMessage) && (
          <div className="px-5 sm:px-7 pt-3">
            {statusMessage && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-[13px] text-emerald-200">
                <Check className="w-4 h-4 shrink-0" />
                <span>{statusMessage}</span>
              </div>
            )}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/30 text-[13px] text-rose-200"
              >
                <span>{errorMessage}</span>
              </div>
            )}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-7 py-5 space-y-5">
          {!isMobile && tab === 'featured' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0D1A33]/70 border border-white/10 p-4 text-[13px] text-[#CBD5E1]">
                <span>
                  Assign curated ranks <strong className="text-white">#1 through #5</strong> separately for{' '}
                  <strong className="text-white">Games</strong> and <strong className="text-white">Apps</strong>.
                  Real play and like counts are never altered.
                </span>
                <div className="inline-flex items-center p-1 rounded-xl bg-[#040914] border border-white/15 shrink-0">
                  {(['Game', 'App'] as const).map((kind) => {
                    const active = rankCategory === kind;
                    const Icon = kind === 'Game' ? Gamepad2 : LayoutGrid;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          setRankCategory(kind);
                          setFeaturedSearch('');
                        }}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[12.5px] font-bold transition-colors ${
                          active
                            ? 'bg-[#F5C542] text-[#1A1202]'
                            : 'text-[#CBD5E1] hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{kind === 'Game' ? 'Games (1–5)' : 'Apps (1–5)'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={featuredSearch}
                  onChange={(e) => setFeaturedSearch(e.target.value)}
                  placeholder={`Filter ${rankCategory === 'Game' ? 'games' : 'apps & dashboards'} by title or creator...`}
                  className="w-full h-10 pl-10 pr-4 rounded-xl bg-[#040914] border border-white/15 text-[13.5px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {(rankCategory === 'Game' ? gameSlots : appSlots).map((slotValue, idx) => {
                  const rankNum = idx + 1;
                  const preview = slotPreview(slotValue);
                  return (
                    <div
                      key={`${rankCategory}-slot-${rankNum}`}
                      className="rounded-2xl border border-white/12 bg-[#040914]/90 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[12px] font-bold uppercase tracking-[0.08em] ${
                            rankNum <= 3 ? 'text-[#FDE68A]' : 'text-[#7DD3FC]'
                          }`}
                        >
                          {rankCategory} {rankNum}
                        </span>
                        {slotValue && (
                          <button
                            type="button"
                            onClick={() => setRankSlot(rankCategory, idx, '')}
                            className="text-[11.5px] text-[#94A3B8] hover:text-white"
                          >
                            Clear
                          </button>
                        )}
                      </div>

                      <select
                        value={slotValue}
                        onChange={(e) => setRankSlot(rankCategory, idx, e.target.value)}
                        aria-label={`${rankCategory} ${rankNum}`}
                        className="w-full h-10 px-3 rounded-xl bg-[#0A1529] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                      >
                        <option value="">Auto (by plays)</option>
                        {preview && !filteredForFeatured.some((p) => p.id === preview.id) && (
                          <option value={preview.id}>
                            {preview.title} ({preview.category})
                          </option>
                        )}
                        {filteredForFeatured.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} · {p.category} ({(p.plays ?? 0).toLocaleString()} plays)
                          </option>
                        ))}
                      </select>

                      <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#0A1529] border border-white/10 flex items-center justify-center">
                        {preview?.imageUrl ? (
                          <img
                            src={preview.imageUrl}
                            alt={preview.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[12px] text-[#64748B]">
                            {preview ? preview.title : 'Automatic rank order'}
                          </span>
                        )}
                      </div>
                      {preview && (
                        <div className="text-[12px] text-[#CBD5E1] truncate">
                          <span className="font-semibold text-white">{preview.title}</span> · by{' '}
                          {preview.author}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <p className="text-[12px] text-[#94A3B8]">
                  Saves both Games (1–5) and Apps (1–5) rankings together.
                </p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveFeaturedSubmit()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[13.5px] font-bold transition-colors disabled:opacity-60"
                >
                  <Check className="w-4 h-4" />
                  <span>{busy ? 'Saving...' : 'Save Rankings 1–5'}</span>
                </button>
              </div>
            </div>
          )}

          {!isMobile && tab === 'manage' && (
            <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5">
              {/* Selector list */}
              <div className="space-y-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={manageSearch}
                    onChange={(e) => setManageSearch(e.target.value)}
                    placeholder="Find game or app..."
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                </div>
                <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredForManage.map((item) => {
                    const selected = item.id === editingId;
                    const hasOverride = Boolean(overrides[item.id]);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setEditingId(item.id);
                          setErrorMessage('');
                          setStatusMessage('');
                        }}
                        className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left border transition-colors ${
                          selected
                            ? 'bg-[#1D6BFF]/20 border-[#38BDF8]/60 text-white'
                            : 'bg-[#040914]/70 border-white/10 text-[#CBD5E1] hover:border-white/25'
                        }`}
                      >
                        <div className="w-12 h-8 rounded-lg overflow-hidden bg-[#0F172A] shrink-0">
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-semibold truncate text-white">
                            {overrides[item.id]?.title ?? item.title}
                          </p>
                          <p className="text-[11px] text-[#94A3B8] truncate">
                            {item.category}
                            {hasOverride ? ' · Edited' : ''}
                            {overrides[item.id]?.hidden ? ' · Hidden' : ''}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editor form */}
              {editingTarget ? (
                <form onSubmit={(e) => void handleSaveEdit(e)} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div>
                      <h3 className="font-display text-[17px] font-bold text-white">
                        Editing: {editingTarget.title}
                      </h3>
                      <p className="text-[11.5px] text-[#94A3B8] font-mono">
                        ID: {editingTarget.id}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {overrides[editingTarget.id] && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResetEdit()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[12px] font-semibold text-[#CBD5E1]"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reset
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy}
                        title="Permanently delete this entry"
                        onClick={() => {
                          if (onRequestDelete) {
                            onRequestDelete(editingTarget);
                          } else if (editingTarget.isUserSubmitted) {
                            void onDeleteSubmission(editingTarget.id);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/30 text-[12px] font-semibold text-rose-200"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>

                  {/* Banner preview + upload/URL controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4 items-start">
                    <div className="aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#040914] border border-white/15 flex items-center justify-center">
                      {activePreviewUrl ? (
                        <img
                          src={activePreviewUrl}
                          alt="Banner preview"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[11.5px] text-[#64748B]">No banner</span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      <label className="block text-[12px] font-semibold text-[#CBD5E1]">
                        Banner image URL (HTTPS)
                      </label>
                      <input
                        type="url"
                        value={editImageUrl}
                        onChange={(e) => {
                          setEditImageUrl(e.target.value);
                          setEditCoverData('');
                        }}
                        placeholder="https://..."
                        className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={bannerFileRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                          onChange={(e) => void handleUploadEditBanner(e.target.files?.[0])}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          disabled={uploadBusy}
                          onClick={() => bannerFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-[12px] font-semibold text-white"
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{uploadBusy ? 'Compressing...' : 'Upload new banner'}</span>
                        </button>
                        {editCoverData && (
                          <button
                            type="button"
                            onClick={() => setEditCoverData('')}
                            className="text-[12px] text-[#94A3B8] hover:text-white"
                          >
                            Clear upload
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <label className="space-y-1">
                      <span className="text-[12px] font-semibold text-[#CBD5E1]">Title</span>
                      <input
                        type="text"
                        required
                        minLength={2}
                        maxLength={80}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-semibold text-[#CBD5E1]">Creator</span>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={editAuthor}
                        onChange={(e) => setEditAuthor(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-semibold text-[#CBD5E1]">Category</span>
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value as ProjectCategory)}
                        className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-[12px] font-semibold text-[#CBD5E1]">Genre / segment</span>
                      <input
                        type="text"
                        maxLength={40}
                        list="admin-genre-options"
                        value={editGenre}
                        onChange={(e) => setEditGenre(e.target.value)}
                        className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#CBD5E1]">Live URL</span>
                    <input
                      type="url"
                      maxLength={300}
                      value={editWebsiteUrl}
                      onChange={(e) => setEditWebsiteUrl(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-[#CBD5E1]">Summary</span>
                    <textarea
                      rows={2}
                      minLength={10}
                      maxLength={240}
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                    />
                  </label>

                  <div className="rounded-xl border border-white/10 bg-[#040914]/65 p-3.5">
                    <MediaManager
                      dark
                      items={editMedia}
                      onChange={(next) => {
                        setEditMedia(next);
                        const cover = resolveCoverFromMedia(next);
                        if (cover?.startsWith('data:image/')) {
                          setEditCoverData(cover);
                          setEditImageUrl('');
                        } else if (cover && cover.startsWith('http')) {
                          setEditCoverData('');
                          setEditImageUrl(cover);
                        }
                      }}
                    />
                  </div>

                  <label className="block space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] font-semibold text-[#CBD5E1]">Prompt</span>
                      <span className="text-[11px] font-mono tabular-nums text-[#94A3B8]">
                        {countPromptWords(editPrompt).toLocaleString()} words · {editPrompt.length.toLocaleString()} chars · No limit
                      </span>
                    </div>
                    <textarea
                      rows={8}
                      minLength={1}
                      value={editPrompt}
                      onChange={(e) => setEditPrompt(e.target.value)}
                      className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] font-mono text-white focus:outline-none focus:border-[#38BDF8] resize-y"
                    />
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <label className="inline-flex items-center gap-2 text-[13px] text-[#CBD5E1] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editHidden}
                        onChange={(e) => setEditHidden(e.target.checked)}
                        className="rounded border-white/25 bg-[#040914]"
                      />
                      <EyeOff className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span>Hide from public catalog</span>
                    </label>
                    <button
                      type="submit"
                      disabled={busy || uploadBusy}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[13.5px] font-bold transition-colors disabled:opacity-60"
                    >
                      <Check className="w-4 h-4" />
                      <span>{busy ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-2xl border border-dashed border-white/15 p-12 text-center text-[#94A3B8] text-[13.5px]">
                  Select any game or app on the left to edit its details or replace its banner.
                </div>
              )}
            </div>
          )}

          {!isMobile && tab === 'add' && (
            <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4 max-w-2xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <label className="space-y-1">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Title</span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g. Neon Drift Arena"
                    className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Category</span>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as ProjectCategory)}
                    className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Creator name</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={newAuthor}
                    onChange={(e) => setNewAuthor(e.target.value)}
                    placeholder={user?.displayName || 'Creator'}
                    className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Live URL</span>
                  <input
                    type="url"
                    required
                    maxLength={300}
                    value={newWebsiteUrl}
                    onChange={(e) => setNewWebsiteUrl(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Genre / category</span>
                  <input
                    type="text"
                    maxLength={40}
                    list="admin-genre-options"
                    value={newGenre}
                    onChange={(e) => setNewGenre(e.target.value)}
                    placeholder="e.g. Superhero, Indian Games, Action, Racing, Arcade"
                    className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>
              </div>
              <datalist id="admin-genre-options">
                {genreSuggestions.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>

              <label className="block space-y-1">
                <span className="text-[12px] font-semibold text-[#CBD5E1]">Summary</span>
                <textarea
                  rows={2}
                  required
                  minLength={10}
                  maxLength={240}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="Short one-sentence description of what this game or app does."
                  className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
                />
              </label>

              <label className="block space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[#CBD5E1]">Original prompt</span>
                  <span className="text-[11px] font-mono tabular-nums text-emerald-300">
                    {countPromptWords(newPrompt).toLocaleString()} words · {newPrompt.length.toLocaleString()} chars · No limit
                  </span>
                </div>
                <textarea
                  rows={8}
                  required
                  minLength={1}
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Enter the full prompt describing gameplay/features, visual aesthetic, layout, controls, audio, and tech stack..."
                  className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] font-mono text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8] resize-y"
                />
              </label>

              <div className="rounded-xl border border-white/10 bg-[#040914]/65 p-3.5">
                <MediaManager dark items={newMedia} onChange={setNewMedia} />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={busy || uploadBusy}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[13.5px] font-bold transition-colors disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>{busy ? 'Publishing...' : 'Publish Entry'}</span>
                </button>
              </div>
            </form>
          )}

          {!isMobile && tab === 'settings' && (() => {
            const devLayout = settingsDraft.layouts[settingsDevice];
            const updateSettingsLayout = <K extends keyof DeviceLayoutConfig>(
              key: K,
              value: DeviceLayoutConfig[K]
            ) => {
              setSettingsDraft((prev) => ({
                ...prev,
                layouts: {
                  ...prev.layouts,
                  [settingsDevice]: {
                    ...prev.layouts[settingsDevice],
                    [key]: value,
                  },
                },
              }));
            };
            const presets =
              settingsDevice === 'mobile'
                ? [
                    { label: 'Compact', value: 8 },
                    { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.mobile.paddingX },
                    { label: 'Wide', value: 24 },
                  ]
                : settingsDevice === 'tablet'
                  ? [
                      { label: 'Compact', value: 12 },
                      { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.tablet.paddingX },
                      { label: 'Wide', value: 36 },
                    ]
                  : [
                      { label: 'Compact', value: 20 },
                      { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.desktop.paddingX },
                      { label: 'Wide', value: 80 },
                    ];

            return (
              <div className="max-w-2xl space-y-5">
                <div className="rounded-xl bg-[#0D1A33]/70 border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-[15px] font-bold text-white">Padding &amp; Page Width</h3>
                    <p className="text-[12.5px] text-[#94A3B8] mt-0.5">
                      Set the default side padding and max width across the entire site. Saved changes load instantly with no jump.
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#040914] border border-white/10">
                    {(
                      [
                        { id: 'desktop' as DeviceBreakpoint, label: 'Desktop', icon: Monitor },
                        { id: 'tablet' as DeviceBreakpoint, label: 'Tablet', icon: Tablet },
                        { id: 'mobile' as DeviceBreakpoint, label: 'Mobile', icon: Smartphone },
                      ] as const
                    ).map((d) => {
                      const Icon = d.icon;
                      const active = settingsDevice === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => setSettingsDevice(d.id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-semibold transition-colors ${
                            active
                              ? 'bg-white text-[#060E1D]'
                              : 'text-[#CBD5E1] hover:text-white hover:bg-white/10'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{d.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#040914]/70 p-5 space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-white">Side padding ({settingsDevice})</span>
                      <span className="font-mono font-bold tabular-nums text-[#7DD3FC]">
                        {devLayout.paddingX}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={160}
                      step={2}
                      value={devLayout.paddingX}
                      onChange={(e) => updateSettingsLayout('paddingX', Number(e.target.value))}
                      className="w-full accent-[#38BDF8] h-1.5 rounded-lg bg-white/15 cursor-pointer"
                    />
                    <div className="flex flex-wrap gap-2 pt-0.5">
                      {presets.map((preset) => {
                        const active = devLayout.paddingX === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => updateSettingsLayout('paddingX', preset.value)}
                            className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold border transition-colors ${
                              active
                                ? 'bg-[#38BDF8]/25 border-[#7DD3FC] text-white'
                                : 'bg-white/[0.04] border-white/12 text-[#CBD5E1] hover:bg-white/[0.1] hover:text-white'
                            }`}
                          >
                            {preset.label} ({preset.value}px)
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-white">Section vertical padding</span>
                      <span className="font-mono font-bold tabular-nums text-[#7DD3FC]">
                        {devLayout.paddingY}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={4}
                      max={64}
                      step={2}
                      value={devLayout.paddingY}
                      onChange={(e) => updateSettingsLayout('paddingY', Number(e.target.value))}
                      className="w-full accent-[#38BDF8] h-1.5 rounded-lg bg-white/15 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-white">Max page width</span>
                      <span className="font-mono font-bold tabular-nums text-[#7DD3FC]">
                        {devLayout.maxWidth}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={settingsDevice === 'mobile' ? 600 : 1024}
                      max={2400}
                      step={20}
                      value={devLayout.maxWidth}
                      onChange={(e) => updateSettingsLayout('maxWidth', Number(e.target.value))}
                      className="w-full accent-[#38BDF8] h-1.5 rounded-lg bg-white/15 cursor-pointer"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const def = DEFAULT_DESIGN_CONFIG.layouts[settingsDevice];
                      setSettingsDraft((prev) => ({
                        ...prev,
                        layouts: {
                          ...prev.layouts,
                          [settingsDevice]: {
                            ...prev.layouts[settingsDevice],
                            paddingX: def.paddingX,
                            paddingY: def.paddingY,
                            maxWidth: def.maxWidth,
                          },
                        },
                      }));
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-[13px] font-semibold text-white transition-colors disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset {settingsDevice} default</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !onSaveLayoutSettings}
                    onClick={async () => {
                      if (!onSaveLayoutSettings) return;
                      setBusy(true);
                      setErrorMessage('');
                      setStatusMessage('');
                      try {
                        await onSaveLayoutSettings(settingsDraft);
                        flashSuccess('Padding settings saved & published live.');
                      } catch (err) {
                        setErrorMessage(
                          err instanceof Error ? err.message : 'Could not save padding settings.'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white hover:bg-[#E2E8F0] text-[#060E1D] text-[13px] font-bold transition-colors disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{busy ? 'Saving...' : 'Save & Publish Live'}</span>
                  </button>
                </div>
              </div>
            );
          })()}

          {(isMobile || tab === 'import') && user && (
            <AdminImportTab
              user={user}
              existingProjects={rawProjects}
              onCreateEntry={onCreateEntry}
              onSuccess={(msg) => flashSuccess(msg)}
              onError={(msg) => setErrorMessage(msg)}
            />
          )}

          {!isMobile && tab === 'blog' && user && (
            <Suspense
              fallback={
                <div className="py-12 text-center text-[13px] text-[#94A3B8]">
                  Loading blog editor...
                </div>
              }
            >
              <BlogAdminTab
                user={user}
                projects={projects}
                onFlashSuccess={(msg) => flashSuccess(msg)}
                onError={(msg) => setErrorMessage(msg)}
              />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
