import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Link2,
  Loader2,
  MoveHorizontal,
  MoveVertical,
  RotateCcw,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  countPromptWords,
  type ProjectCategory,
  type ShowcaseProject,
} from '../data/projects';
import {
  isOwnerUser,
  isValidBannerHttpUrl,
  type CatalogOverrideDoc,
  type CatalogOverridePatch,
} from '../lib/admin';
import {
  COVER_IMAGE_PATTERN,
  isValidCoverImageData,
  MAX_COVER_IMAGE_CHARS,
  processCoverImageFile,
} from '../lib/imageUpload';
import { isValidWebsiteUrl, normalizeWebsiteUrl } from '../lib/submissions';

interface BannerEditModalProps {
  isOpen: boolean;
  user: User | null;
  project: ShowcaseProject | null;
  override?: CatalogOverrideDoc;
  onClose: () => void;
  onSaveOverride: (projectId: string, patch: CatalogOverridePatch) => Promise<void>;
  onOpenFullEditor?: (project: ShowcaseProject) => void;
}

const TARGET_ASPECT = 16 / 10;
const CATEGORIES: ProjectCategory[] = ['Game', 'App', 'Dashboard'];
const GAME_CATEGORY_OPTIONS = [
  'Multiplayer',
  'Kids',
  'Superhero',
  'AAA',
  'Indian Games',
  'Classic Games',
] as const;

const LIGHT_FIELD =
  'w-full px-3.5 py-2.5 text-[14px] rounded-xl bg-[#F5F6F8] border border-black/[0.07] text-[#0B0D14] placeholder:text-[#94A3B8] focus:outline-none focus:bg-white focus:border-black/25 focus:ring-2 focus:ring-black/[0.04] transition-all';

async function renderCroppedBannerDataUrl(
  src: string,
  panX: number,
  panY: number,
  zoom: number
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    if (!src.startsWith('data:')) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode banner image.'));
    el.src = src;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (srcW < 1 || srcH < 1) {
    throw new Error('Banner image has invalid dimensions.');
  }

  const srcAspect = srcW / srcH;
  let baseCropW = srcW;
  let baseCropH = srcH;
  if (srcAspect > TARGET_ASPECT) {
    baseCropW = srcH * TARGET_ASPECT;
  } else {
    baseCropH = srcW / TARGET_ASPECT;
  }

  const safeZoom = Math.max(1, Math.min(2.5, zoom));
  const cropW = baseCropW / safeZoom;
  const cropH = baseCropH / safeZoom;

  const maxOffsetX = Math.max(0, srcW - cropW);
  const maxOffsetY = Math.max(0, srcH - cropH);

  const sx = ((Math.max(-100, Math.min(100, panX)) + 100) / 200) * maxOffsetX;
  const sy = ((Math.max(-100, Math.min(100, panY)) + 100) / 200) * maxOffsetY;

  const attempts: Array<{ w: number; h: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { w: 960, h: 600, mime: 'image/webp', quality: 0.82 },
    { w: 840, h: 525, mime: 'image/webp', quality: 0.72 },
    { w: 720, h: 450, mime: 'image/webp', quality: 0.6 },
    { w: 800, h: 500, mime: 'image/jpeg', quality: 0.74 },
    { w: 680, h: 425, mime: 'image/jpeg', quality: 0.62 },
    { w: 560, h: 350, mime: 'image/jpeg', quality: 0.5 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image editing is not supported in this browser.');
  }

  for (const attempt of attempts) {
    canvas.width = attempt.w;
    canvas.height = attempt.h;
    if (attempt.mime === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, attempt.w, attempt.h);
    } else {
      ctx.clearRect(0, 0, attempt.w, attempt.h);
    }
    ctx.drawImage(img, sx, sy, cropW, cropH, 0, 0, attempt.w, attempt.h);
    const dataUrl = canvas.toDataURL(attempt.mime, attempt.quality);
    if (
      dataUrl.length <= MAX_COVER_IMAGE_CHARS &&
      COVER_IMAGE_PATTERN.test(dataUrl) &&
      isValidCoverImageData(dataUrl)
    ) {
      return dataUrl;
    }
  }

  throw new Error('Could not compress banner small enough. Try a smaller image.');
}

function isSameOriginUrl(url: string): boolean {
  if (url.startsWith('/') && !url.startsWith('//')) return true;
  if (url.startsWith('data:')) return true;
  try {
    return new URL(url, window.location.origin).origin === window.location.origin;
  } catch {
    return false;
  }
}

export function BannerEditModal({
  isOpen,
  user,
  project,
  override,
  onClose,
  onSaveOverride,
  onOpenFullEditor,
}: BannerEditModalProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Game');
  const [genre, setGenre] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [summary, setSummary] = useState('');
  const [prompt, setPrompt] = useState('');

  const [sourceUrl, setSourceUrl] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [dirtyImage, setDirtyImage] = useState(false);
  const [uploadedNew, setUploadedNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen || !project) return;
    const initialImg = override?.coverImageData || override?.imageUrl || project.imageUrl || '';
    setTitle(override?.title ?? project.title);
    setCategory(override?.category ?? project.category);
    setGenre(override?.genre ?? project.genre ?? '');
    setWebsiteUrl(override?.websiteUrl ?? project.websiteUrl ?? '');
    setSummary(override?.summary ?? project.summary ?? '');
    setPrompt(override?.prompt ?? project.prompt ?? '');
    setSourceUrl(initialImg);
    setUrlInput(initialImg.startsWith('http') ? initialImg : '');
    setShowUrlField(false);
    setPanX(0);
    setPanY(0);
    setZoom(1);
    setDirtyImage(false);
    setUploadedNew(false);
    setError('');
  }, [isOpen, project, override]);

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

  if (!isOpen || !project || !isOwnerUser(user)) return null;

  const isAdjusted = panX !== 0 || panY !== 0 || zoom !== 1;
  const objPosX = (panX + 100) / 2;
  const objPosY = (panY + 100) / 2;
  const promptWordCount = countPromptWords(prompt);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!sourceUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const sens = 220 / Math.max(120, Math.min(rect.width, rect.height) * zoom);
    setPanX(Math.max(-100, Math.min(100, Math.round(st.startPanX - dx * sens))));
    setPanY(Math.max(-100, Math.min(100, Math.round(st.startPanY - dy * sens))));
    setDirtyImage(true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st && st.pointerId === e.pointerId) {
      dragRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const dataUrl = await processCoverImageFile(file);
      setSourceUrl(dataUrl);
      setUrlInput('');
      setShowUrlField(false);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setDirtyImage(true);
      setUploadedNew(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load image.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleApplyUrl = () => {
    const trimmed = urlInput.trim();
    if (!isValidBannerHttpUrl(trimmed)) {
      setError('Enter a valid http:// or https:// image URL.');
      return;
    }
    setError('');
    setSourceUrl(trimmed);
    setPanX(0);
    setPanY(0);
    setZoom(1);
    setDirtyImage(true);
    setUploadedNew(false);
    setShowUrlField(false);
  };

  const handleResetFraming = () => {
    setPanX(0);
    setPanY(0);
    setZoom(1);
  };

  const resolveProxyDataUrl = async (url: string): Promise<string> => {
    if (isSameOriginUrl(url)) return url;
    if (!user) throw new Error('Sign in required.');
    const token = await user.getIdToken();
    const res = await fetch('/api/proxy-image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json().catch(() => ({}))) as { dataUrl?: string; error?: string };
    if (!res.ok || typeof data.dataUrl !== 'string' || !data.dataUrl.startsWith('data:image/')) {
      throw new Error(
        data.error || 'Could not load external banner for cropping. Try uploading an image instead.'
      );
    }
    return data.dataUrl;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !project) return;

    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanPrompt = prompt.trim();
    const cleanGenre = genre.trim();
    const rawUrl = websiteUrl.trim();

    if (cleanTitle.length < 2 || cleanTitle.length > 80) {
      setError('Title must be between 2 and 80 characters.');
      return;
    }
    if (cleanSummary && (cleanSummary.length < 10 || cleanSummary.length > 240)) {
      setError('Summary must be between 10 and 240 characters.');
      return;
    }
    if (cleanPrompt.length < 1) {
      setError('Prompt / code cannot be empty.');
      return;
    }

    let normalizedUrl: string | undefined;
    if (rawUrl) {
      normalizedUrl = normalizeWebsiteUrl(rawUrl);
      if (!isValidWebsiteUrl(normalizedUrl)) {
        setError('Enter a valid live URL starting with https:// or http://.');
        return;
      }
    }

    setSaving(true);
    setError('');
    try {
      const patch: CatalogOverridePatch = {};
      if (cleanTitle !== (override?.title ?? project.title)) {
        patch.title = cleanTitle;
      }
      if (category !== (override?.category ?? project.category)) {
        patch.category = category;
      }
      if (cleanGenre && cleanGenre !== (override?.genre ?? project.genre ?? '')) {
        patch.genre = cleanGenre.slice(0, 40);
      }
      if (cleanSummary && cleanSummary !== (override?.summary ?? project.summary ?? '')) {
        patch.summary = cleanSummary;
      }
      if (cleanPrompt !== (override?.prompt ?? project.prompt ?? '')) {
        patch.prompt = cleanPrompt;
        patch.promptWords = Math.max(1, countPromptWords(cleanPrompt));
      }
      if (normalizedUrl && normalizedUrl !== (override?.websiteUrl ?? project.websiteUrl ?? '')) {
        patch.websiteUrl = normalizedUrl;
      }

      if (sourceUrl && (isAdjusted || uploadedNew || dirtyImage)) {
        if (isAdjusted || uploadedNew) {
          const safeSrc = await resolveProxyDataUrl(sourceUrl);
          patch.coverImageData = await renderCroppedBannerDataUrl(safeSrc, panX, panY, zoom);
        } else if (sourceUrl.startsWith('data:image/')) {
          if (isValidCoverImageData(sourceUrl)) {
            patch.coverImageData = sourceUrl;
          }
        } else if (isValidBannerHttpUrl(sourceUrl)) {
          patch.imageUrl = sourceUrl.trim();
        }
      }

      if (Object.keys(patch).length > 0) {
        await onSaveOverride(project.id, patch);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/45 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="banner-edit-title"
      onClick={onClose}
    >
      <form
        onSubmit={(e) => void handleSave(e)}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[94dvh] sm:max-h-[90vh] flex flex-col rounded-t-[26px] sm:rounded-[26px] bg-white border border-black/[0.06] text-[#0B0D14] shadow-[0_32px_90px_-20px_rgba(15,23,42,0.28)] overflow-hidden animate-modal-enter"
      >
        {/* Crisp minimal light header */}
        <header className="shrink-0 flex items-center justify-between gap-4 px-6 sm:px-7 py-4 border-b border-black/[0.06]">
          <div className="min-w-0">
            <h2
              id="banner-edit-title"
              className="font-display text-[17px] font-semibold tracking-[-0.02em] text-[#0B0D14] truncate"
            >
              Edit Details
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="submit"
              disabled={saving || uploading}
              className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-full bg-[#0B0D14] hover:bg-[#1E293B] active:scale-[0.98] text-white text-[13px] font-semibold transition-all disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? 'Saving...' : 'Save'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close editor"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full text-[#64748B] hover:text-[#0B0D14] hover:bg-black/[0.05] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable clean 2-column light studio body */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 sm:px-7 py-6">
          {error && (
            <p
              className="mb-5 text-[13px] font-medium text-rose-600 flex items-center gap-1.5"
              role="alert"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-7 items-start">
            {/* Left column: Banner adjustment & Live URL */}
            <div className="space-y-4 lg:sticky lg:top-0">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-[#64748B]">Banner</span>
                  <div className="flex items-center gap-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={(e) => void handleUploadFile(e.target.files?.[0])}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 h-7 rounded-full bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[11.5px] font-medium text-[#0B0D14] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {uploading ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Upload className="w-3 h-3" />
                      )}
                      <span>{uploading ? 'Loading' : 'Replace'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowUrlField((prev) => !prev)}
                      className={`inline-flex items-center gap-1 px-2.5 h-7 rounded-full text-[11.5px] font-medium transition-colors cursor-pointer ${
                        showUrlField
                          ? 'bg-[#0B0D14] text-white'
                          : 'bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#475569] hover:text-[#0B0D14]'
                      }`}
                    >
                      <Link2 className="w-3 h-3" />
                      <span>URL</span>
                    </button>
                    <button
                      type="button"
                      disabled={!isAdjusted}
                      onClick={handleResetFraming}
                      aria-label="Reset banner framing"
                      title="Reset framing"
                      className="inline-flex items-center justify-center w-7 h-7 rounded-full text-[#64748B] hover:text-[#0B0D14] hover:bg-[#F3F4F6] disabled:opacity-30 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#F1F5F9] border border-black/[0.08] select-none touch-none cursor-grab active:cursor-grabbing shadow-[0_8px_24px_-12px_rgba(15,23,42,0.18)]"
                >
                  {sourceUrl ? (
                    <img
                      src={sourceUrl}
                      alt={title || project.title}
                      draggable={false}
                      style={{
                        objectPosition: `${objPosX}% ${objPosY}%`,
                        transform: `scale(${zoom})`,
                        transformOrigin: `${objPosX}% ${objPosY}%`,
                      }}
                      className="w-full h-full object-cover pointer-events-none"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[13px] text-[#94A3B8]">
                      No banner image
                    </div>
                  )}

                  {sourceUrl && (
                    <span className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-white/88 backdrop-blur-md text-[11px] font-medium text-[#0B0D14] shadow-sm">
                      Drag to reposition
                    </span>
                  )}
                </div>

                {showUrlField && (
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com/banner.jpg"
                      className={`${LIGHT_FIELD} py-2 text-[13px]`}
                    />
                    <button
                      type="button"
                      onClick={handleApplyUrl}
                      className="px-3.5 h-9 rounded-xl bg-[#0B0D14] text-white text-[12.5px] font-semibold hover:bg-[#1E293B] transition-colors shrink-0 cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                )}
              </div>

              {/* Clean minimal banner sliders */}
              <div className="space-y-3 pt-1">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="inline-flex items-center gap-1.5 text-[#475569] font-medium">
                      <ZoomIn className="w-3.5 h-3.5 text-[#94A3B8]" />
                      Banner size / zoom
                    </span>
                    <span className="tabular-nums font-semibold text-[#0B0D14]">
                      {zoom.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={2.5}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => {
                      setZoom(parseFloat(e.target.value));
                      setDirtyImage(true);
                    }}
                    className="w-full h-1.5 accent-[#0B0D14] cursor-pointer"
                  />
                </label>

                <div className="grid grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-1 text-[#475569] font-medium">
                        <MoveHorizontal className="w-3.5 h-3.5 text-[#94A3B8]" />
                        X
                      </span>
                      <span className="tabular-nums text-[#0B0D14] font-medium">{panX}</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={1}
                      value={panX}
                      onChange={(e) => {
                        setPanX(parseInt(e.target.value, 10));
                        setDirtyImage(true);
                      }}
                      className="w-full h-1.5 accent-[#0B0D14] cursor-pointer"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-1 text-[#475569] font-medium">
                        <MoveVertical className="w-3.5 h-3.5 text-[#94A3B8]" />
                        Y
                      </span>
                      <span className="tabular-nums text-[#0B0D14] font-medium">{panY}</span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={1}
                      value={panY}
                      onChange={(e) => {
                        setPanY(parseInt(e.target.value, 10));
                        setDirtyImage(true);
                      }}
                      className="w-full h-1.5 accent-[#0B0D14] cursor-pointer"
                    />
                  </label>
                </div>
              </div>

              <label className="block space-y-1.5 pt-2 border-t border-black/[0.06]">
                <span className="text-[12px] font-medium text-[#64748B]">Game link</span>
                <input
                  type="url"
                  maxLength={300}
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://"
                  className={`${LIGHT_FIELD} text-[13px]`}
                />
              </label>
            </div>

            {/* Right column: Game name, Category/Genre, Summary, Code / Prompt */}
            <div className="space-y-4 min-w-0">
              <label className="block space-y-1.5">
                <span className="text-[12px] font-medium text-[#64748B]">Game name</span>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Game title"
                  className={`${LIGHT_FIELD} font-medium`}
                />
              </label>

              <div className="space-y-4">
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[12px] font-medium text-[#64748B] block">Category</span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F3F4F6] border border-black/[0.05] w-full overflow-hidden">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategory(cat)}
                        className={`min-w-0 h-9 px-2.5 text-[12.5px] font-semibold rounded-lg transition-all truncate cursor-pointer ${
                          category === cat
                            ? 'bg-white text-[#0B0D14] shadow-[0_1px_4px_rgba(15,23,42,0.12)]'
                            : 'text-[#64748B] hover:text-[#0B0D14]'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 min-w-0">
                  <span className="text-[12px] font-medium text-[#64748B] block">
                    {category === 'Game' ? 'Game category' : 'Genre'}
                  </span>
                  {category === 'Game' && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {GAME_CATEGORY_OPTIONS.map((option) => {
                        const selected = genre.trim().toLowerCase() === option.toLowerCase();
                        return (
                          <button
                            key={option}
                            type="button"
                            onClick={() => setGenre(option)}
                            aria-pressed={selected}
                            className={`h-9 px-2.5 rounded-xl text-[12px] font-semibold border transition-all truncate cursor-pointer ${
                              selected
                                ? 'bg-[#0B0D14] text-white border-[#0B0D14] shadow-sm'
                                : 'bg-[#F5F6F8] text-[#475569] border-black/[0.06] hover:bg-[#ECEEF2] hover:text-[#0B0D14]'
                            }`}
                          >
                            {option}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={40}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder={category === 'Game' ? 'Or type custom category...' : 'SaaS, Tool, Analytics...'}
                    aria-label={category === 'Game' ? 'Custom game category' : 'Genre'}
                    className={LIGHT_FIELD}
                  />
                </div>
              </div>

              <label className="block space-y-1.5">
                <span className="text-[12px] font-medium text-[#64748B]">Summary</span>
                <input
                  type="text"
                  maxLength={240}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Short one-line description"
                  className={LIGHT_FIELD}
                />
              </label>

              <label className="block space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#64748B]">Prompt / Code</span>
                  <span className="tabular-nums text-[#94A3B8]">
                    {promptWordCount.toLocaleString()} words
                  </span>
                </div>
                <textarea
                  rows={10}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Edit prompt or code..."
                  className={`${LIGHT_FIELD} font-mono text-[12.5px] leading-relaxed resize-y min-h-[210px]`}
                />
              </label>
            </div>
          </div>
        </div>

        {/* Quiet minimal light footer */}
        <footer className="shrink-0 flex items-center justify-between gap-3 px-6 sm:px-7 py-3.5 border-t border-black/[0.06] bg-[#FAFAFB]">
          {onOpenFullEditor ? (
            <button
              type="button"
              onClick={() => onOpenFullEditor(project)}
              className="text-[12px] font-medium text-[#64748B] hover:text-[#0B0D14] transition-colors cursor-pointer"
            >
              Manage rankings &amp; more
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="text-[12.5px] font-medium text-[#64748B] hover:text-[#0B0D14] transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </footer>
      </form>
    </div>
  );
}
