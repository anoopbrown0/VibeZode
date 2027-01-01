import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Gamepad2,
  Link2,
  Loader2,
  LogIn,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  countPromptWords,
  type ProjectCategory,
  type ShowcaseProject,
} from '../data/projects';
import type { PromptSource } from '../data/promptAudit';
import {
  COVER_IMAGE_PATTERN,
  isValidCoverImageData,
  MAX_COVER_IMAGE_CHARS,
  processCoverImageFile,
} from '../lib/imageUpload';
import { isSafeHttpUrl, type ProjectMediaItem } from '../lib/media';
import { getProjectPath, isSafeHref, toAbsoluteUrl } from '../lib/slug';
import { isValidWebsiteUrl, normalizeWebsiteUrl } from '../lib/submissions';
import { useAuth } from '../context/AuthContext';

export interface SubmitProjectPayload {
  title: string;
  category: ProjectCategory;
  genre?: string;
  summary: string;
  prompt: string;
  promptWords: number;
  promptSource?: PromptSource;
  websiteUrl: string;
  authorName: string;
  coverImageData?: string;
  media?: ProjectMediaItem[];
}

interface ExtractedItemResponse {
  title: string;
  category: ProjectCategory;
  genre?: string;
  summary: string;
  prompt: string;
  authorName: string;
  websiteUrl: string;
  imageUrl?: string;
  promptSource?: PromptSource;
}

interface PublishedEntryInfo {
  id: string;
  title: string;
  category: ProjectCategory;
  websiteUrl: string;
  shareUrl: string;
}

type DirectoryItemStatus = 'submitting' | 'added' | 'duplicate' | 'error';

interface DirectoryGameCard {
  key: string;
  item: ExtractedItemResponse;
  status: DirectoryItemStatus;
  shareUrl: string;
  errorMsg?: string;
}

interface SubmitPromptModalProps {
  isOpen: boolean;
  existingProjects?: ShowcaseProject[];
  onClose: () => void;
  onSubmit: (payload: SubmitProjectPayload) => Promise<ShowcaseProject | void>;
}

const CATEGORIES: ProjectCategory[] = ['Game', 'App', 'Dashboard'];

const COMMON_GAME_GENRES = [
  'Superhero',
  'Indian Games',
  'Action',
  'Arcade',
  'Racing',
  'Shooter',
  'Puzzle',
  'Sports',
  'Adventure',
  'Fighting',
  'Simulation',
  'Parkour',
  'Sandbox',
  'Driving',
];

const GOLD_BUTTON_CLASS =
  'bg-gradient-to-b from-[#FDE68A] via-[#F59E0B] to-[#D97706] hover:from-[#FEF08A] hover:via-[#FBBF24] hover:to-[#B45309] active:scale-[0.98] text-[#1C1003] shadow-[0_6px_20px_-8px_rgba(245,158,11,0.6),inset_0_1px_0.5px_rgba(255,255,255,0.68)]';

const FIELD_CLASS =
  'w-full px-3.5 py-2.5 text-[14px] rounded-xl bg-white/[0.03] border border-white/[0.07] text-white placeholder:text-white/30 focus:outline-none focus:bg-white/[0.045] focus:border-white/25 transition-colors';

function looksLikeFetchableUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 7) return false;
  const normalized = normalizeWebsiteUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname;
    if (!host || !host.includes('.') || host.endsWith('.')) return false;
    const tld = host.split('.').pop() ?? '';
    return tld.length >= 2 && isValidWebsiteUrl(normalized);
  } catch {
    return false;
  }
}

function normalizeUrlForDup(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(normalizeWebsiteUrl(raw));
    return `${u.hostname.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function buildPayloadFromExtracted(
  item: ExtractedItemResponse,
  fallbackAuthor: string
): SubmitProjectPayload {
  const cleanTitle = (item.title || 'Untitled').trim().slice(0, 80);
  const cleanCategory: ProjectCategory = CATEGORIES.includes(item.category)
    ? item.category
    : 'Game';
  const cleanSummaryRaw = (item.summary || `Play ${cleanTitle} right in your browser.`).trim();
  const cleanSummary =
    cleanSummaryRaw.length >= 10
      ? cleanSummaryRaw.slice(0, 240)
      : `Play ${cleanTitle} right in your browser.`.slice(0, 240);
  const cleanPrompt =
    (item.prompt || '').trim() ||
    `Build ${cleanTitle} as an instant browser ${cleanCategory.toLowerCase()} inspired by ${item.websiteUrl}.`;
  const media: ProjectMediaItem[] | undefined =
    item.imageUrl && isSafeHttpUrl(item.imageUrl)
      ? [
          {
            id: `cover_dir_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
            type: 'image' as const,
            url: item.imageUrl.trim().slice(0, 500),
            alt: cleanTitle.slice(0, 120),
            isCover: true,
          },
        ]
      : undefined;

  return {
    title: cleanTitle.length >= 2 ? cleanTitle : 'Game',
    category: cleanCategory,
    ...(item.genre?.trim() ? { genre: item.genre.trim().slice(0, 40) } : {}),
    summary: cleanSummary,
    prompt: cleanPrompt,
    promptWords: Math.max(1, countPromptWords(cleanPrompt)),
    promptSource: item.promptSource === 'creator' ? 'creator' : 'ai-generated',
    websiteUrl: normalizeWebsiteUrl(item.websiteUrl).slice(0, 300),
    authorName: (item.authorName?.trim() || fallbackAuthor || 'Creator').slice(0, 60),
    ...(media ? { media } : {}),
  };
}

async function renderCroppedCoverDataUrl(
  src: string,
  panX: number,
  panY: number,
  zoom: number
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode screenshot for cropping.'));
    el.src = src;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (srcW < 1 || srcH < 1) {
    throw new Error('Screenshot has invalid dimensions.');
  }

  const attempts: Array<{ w: number; h: number; mime: 'image/webp' | 'image/jpeg'; quality: number }> = [
    { w: 960, h: 600, mime: 'image/webp', quality: 0.8 },
    { w: 840, h: 525, mime: 'image/webp', quality: 0.7 },
    { w: 720, h: 450, mime: 'image/webp', quality: 0.58 },
    { w: 800, h: 500, mime: 'image/jpeg', quality: 0.72 },
    { w: 680, h: 425, mime: 'image/jpeg', quality: 0.6 },
    { w: 560, h: 350, mime: 'image/jpeg', quality: 0.5 },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image cropping is not supported in this browser.');
  }

  const targetAspect = 16 / 10;
  const srcAspect = srcW / srcH;

  let baseCropW = srcW;
  let baseCropH = srcH;
  if (srcAspect > targetAspect) {
    baseCropW = srcH * targetAspect;
  } else {
    baseCropH = srcW / targetAspect;
  }

  const safeZoom = Math.max(1, Math.min(2.5, zoom));
  const cropW = baseCropW / safeZoom;
  const cropH = baseCropH / safeZoom;

  const maxOffsetX = Math.max(0, srcW - cropW);
  const maxOffsetY = Math.max(0, srcH - cropH);

  const sx = ((Math.max(-100, Math.min(100, panX)) + 100) / 200) * maxOffsetX;
  const sy = ((Math.max(-100, Math.min(100, panY)) + 100) / 200) * maxOffsetY;

  for (const attempt of attempts) {
    canvas.width = attempt.w;
    canvas.height = attempt.h;
    if (attempt.mime === 'image/jpeg') {
      ctx.fillStyle = '#09090B';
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

  throw new Error('Could not compress the adjusted screenshot small enough.');
}

function DirectoryCardThumb({
  src,
  title,
}: {
  src?: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div className="relative aspect-[16/10] w-full rounded-xl overflow-hidden bg-[#111114] border border-white/[0.06]">
      {showImage ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#141418] to-[#0D0D10] text-white/25">
          <Gamepad2 className="w-6 h-6" />
        </div>
      )}
    </div>
  );
}

export function SubmitPromptModal({
  isOpen,
  existingProjects = [],
  onClose,
  onSubmit,
}: SubmitPromptModalProps) {
  const { user, signingIn, signInWithGoogle, authError } = useAuth();

  const [step, setStep] = useState<'link' | 'review' | 'directory' | 'published'>('link');

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Game');
  const [genre, setGenre] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [author, setAuthor] = useState('');
  const [summary, setSummary] = useState('');
  const [prompt, setPrompt] = useState('');
  const [promptSource, setPromptSource] = useState<PromptSource>('creator');

  const [directoryCards, setDirectoryCards] = useState<DirectoryGameCard[]>([]);
  const [directorySourceUrl, setDirectorySourceUrl] = useState('');
  const [directorySkippedCount, setDirectorySkippedCount] = useState(0);
  const [copiedCardKey, setCopiedCardKey] = useState<string | null>(null);

  const [fetching, setFetching] = useState(false);
  const [fetchWarning, setFetchWarning] = useState('');
  const fetchAbortRef = useRef<number>(0);

  const [rawScreenshotSrc, setRawScreenshotSrc] = useState<string | null>(null);
  const [screenshotIsDataUrl, setScreenshotIsDataUrl] = useState(false);
  const [screenshotLoading, setScreenshotLoading] = useState(false);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [zoom, setZoom] = useState(1);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
  } | null>(null);
  const replaceFileInputRef = useRef<HTMLInputElement | null>(null);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [publishedEntry, setPublishedEntry] = useState<PublishedEntryInfo | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);

  const existingUrlSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of existingProjects) {
      if (p.websiteUrl) set.add(normalizeUrlForDup(p.websiteUrl));
    }
    return set;
  }, [existingProjects]);

  const isDuplicate =
    Boolean(websiteUrl.trim()) && existingUrlSet.has(normalizeUrlForDup(websiteUrl));

  useEffect(() => {
    if (user?.displayName && !author) {
      setAuthor(user.displayName);
    }
  }, [user?.displayName, author]);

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

  const resetAll = useCallback(() => {
    fetchAbortRef.current++;
    setStep('link');
    setTitle('');
    setCategory('Game');
    setGenre('');
    setWebsiteUrl('');
    setSummary('');
    setPrompt('');
    setPromptSource('creator');
    setDirectoryCards([]);
    setDirectorySourceUrl('');
    setDirectorySkippedCount(0);
    setCopiedCardKey(null);
    setError('');
    setFetchWarning('');
    setPublishedEntry(null);
    setLinkCopied(false);
    setSubmitting(false);
    setFetching(false);
    setRawScreenshotSrc(null);
    setScreenshotIsDataUrl(false);
    setPanX(0);
    setPanY(0);
    setZoom(1);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      resetAll();
    }
  }, [isOpen, resetAll]);

  const loadScreenshotForAdjustment = useCallback(
    async (imageUrl: string, reqId: number) => {
      if (!user) return;
      const trimmed = imageUrl.trim();
      if (!isSafeHttpUrl(trimmed)) return;

      setScreenshotLoading(true);
      try {
        const token = await user.getIdToken();
        const proxyRes = await fetch('/api/proxy-image', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ url: trimmed }),
        });
        const data = (await proxyRes.json().catch(() => ({}))) as { dataUrl?: string };
        if (fetchAbortRef.current !== reqId) return;

        if (
          proxyRes.ok &&
          typeof data.dataUrl === 'string' &&
          data.dataUrl.startsWith('data:image/')
        ) {
          setRawScreenshotSrc(data.dataUrl);
          setScreenshotIsDataUrl(true);
        } else {
          setRawScreenshotSrc(trimmed);
          setScreenshotIsDataUrl(false);
        }
        setPanX(0);
        setPanY(0);
        setZoom(1);
      } catch {
        if (fetchAbortRef.current !== reqId) return;
        setRawScreenshotSrc(trimmed);
        setScreenshotIsDataUrl(false);
        setPanX(0);
        setPanY(0);
        setZoom(1);
      } finally {
        if (fetchAbortRef.current === reqId) {
          setScreenshotLoading(false);
        }
      }
    },
    [user]
  );

  const autoSubmitDirectoryCards = useCallback(
    async (cards: DirectoryGameCard[], reqId: number) => {
      const fallbackAuthor = author.trim() || user?.displayName || 'Creator';
      for (const card of cards) {
        if (fetchAbortRef.current !== reqId) return;
        if (card.status === 'duplicate' || card.status === 'added') continue;
        try {
          const payload = buildPayloadFromExtracted(card.item, fallbackAuthor);
          const created = await onSubmit(payload);
          if (fetchAbortRef.current !== reqId) return;
          const shareUrl = toAbsoluteUrl(
            getProjectPath({
              id: created?.id || payload.title,
              title: created?.title || payload.title,
              category: created?.category || payload.category,
            })
          );
          setDirectoryCards((prev) =>
            prev.map((c) =>
              c.key === card.key
                ? { ...c, status: 'added', shareUrl, errorMsg: undefined }
                : c
            )
          );
        } catch (err) {
          if (fetchAbortRef.current !== reqId) return;
          setDirectoryCards((prev) =>
            prev.map((c) =>
              c.key === card.key
                ? {
                    ...c,
                    status: 'error',
                    errorMsg:
                      err instanceof Error ? err.message : 'Could not add automatically.',
                  }
                : c
            )
          );
        }
      }
    },
    [author, onSubmit, user?.displayName]
  );

  const handleRetryDirectoryCard = async (cardKey: string) => {
    const target = directoryCards.find((c) => c.key === cardKey);
    if (!target || !user) return;
    setDirectoryCards((prev) =>
      prev.map((c) => (c.key === cardKey ? { ...c, status: 'submitting', errorMsg: undefined } : c))
    );
    try {
      const payload = buildPayloadFromExtracted(
        target.item,
        author.trim() || user.displayName || 'Creator'
      );
      const created = await onSubmit(payload);
      const shareUrl = toAbsoluteUrl(
        getProjectPath({
          id: created?.id || payload.title,
          title: created?.title || payload.title,
          category: created?.category || payload.category,
        })
      );
      setDirectoryCards((prev) =>
        prev.map((c) =>
          c.key === cardKey ? { ...c, status: 'added', shareUrl, errorMsg: undefined } : c
        )
      );
    } catch (err) {
      setDirectoryCards((prev) =>
        prev.map((c) =>
          c.key === cardKey
            ? {
                ...c,
                status: 'error',
                errorMsg: err instanceof Error ? err.message : 'Retry failed.',
              }
            : c
        )
      );
    }
  };

  const handlePasteLink = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        setWebsiteUrl(text.trim().slice(0, 300));
        setError('');
      }
    } catch {
      // Clipboard read may be blocked by browser permissions
    }
  };

  const handleFetchDetails = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      setError('Please sign in with Google first.');
      return;
    }
    const normalized = normalizeWebsiteUrl(websiteUrl);
    if (!looksLikeFetchableUrl(normalized)) {
      setError('Enter a valid game, app, or website URL.');
      return;
    }

    const reqId = ++fetchAbortRef.current;
    setFetching(true);
    setFetchWarning('');
    setError('');

    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/submit/fetch-link', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: normalized }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        mode?: 'single' | 'directory';
        sourceUrl?: string;
        item?: ExtractedItemResponse;
        items?: ExtractedItemResponse[];
        skippedBrokenCount?: number;
        warning?: string;
        error?: string;
      };

      if (fetchAbortRef.current !== reqId) return;

      if (!res.ok) {
        setFetchWarning(
          typeof data.error === 'string'
            ? data.error
            : 'Could not auto-fetch from that link. Complete the details below.'
        );
        setWebsiteUrl(normalized);
        setStep('review');
        return;
      }

      if (data.mode === 'directory' && Array.isArray(data.items) && data.items.length > 0) {
        const seenDup = new Set(existingUrlSet);
        const cards: DirectoryGameCard[] = data.items.map((item, idx) => {
          const urlKey = normalizeUrlForDup(item.websiteUrl);
          const isAlready = Boolean(urlKey && seenDup.has(urlKey));
          if (urlKey) seenDup.add(urlKey);
          const shareUrl = toAbsoluteUrl(
            getProjectPath({
              id: `dir-${idx}-${item.title}`,
              title: item.title,
              category: CATEGORIES.includes(item.category) ? item.category : 'Game',
            })
          );
          return {
            key: `dir_${Date.now().toString(36)}_${idx}`,
            item,
            status: isAlready ? 'duplicate' : 'submitting',
            shareUrl,
          };
        });

        setDirectorySourceUrl(data.sourceUrl || normalized);
        setDirectorySkippedCount(data.skippedBrokenCount ?? 0);
        setDirectoryCards(cards);
        if (data.warning) setFetchWarning(data.warning);
        setStep('directory');
        setFetching(false);

        void autoSubmitDirectoryCards(cards, reqId);
        return;
      }

      if (!data.item) {
        setFetchWarning('Could not extract details from that link.');
        setWebsiteUrl(normalized);
        setStep('review');
        return;
      }

      const item = data.item;
      setWebsiteUrl((item.websiteUrl || normalized).trim().slice(0, 300));
      if (item.title?.trim()) setTitle(item.title.trim().slice(0, 80));
      if (item.category && CATEGORIES.includes(item.category)) setCategory(item.category);
      if (item.genre?.trim()) setGenre(item.genre.trim().slice(0, 40));
      if (item.summary?.trim()) setSummary(item.summary.trim().slice(0, 240));
      if (item.prompt?.trim()) {
        setPrompt(item.prompt.trim());
        setPromptSource(item.promptSource === 'creator' ? 'creator' : 'ai-generated');
      }
      if (item.authorName?.trim()) {
        setAuthor(item.authorName.trim().slice(0, 60));
      }

      if (item.imageUrl && isSafeHttpUrl(item.imageUrl)) {
        void loadScreenshotForAdjustment(item.imageUrl, reqId);
      }
      if (data.warning) {
        setFetchWarning(data.warning);
      }
      setStep('review');
    } catch (err) {
      if (fetchAbortRef.current !== reqId) return;
      setFetchWarning(
        err instanceof Error
          ? err.message
          : 'Could not auto-fetch from that link. Complete the details below.'
      );
      setWebsiteUrl(normalized);
      setStep('review');
    } finally {
      if (fetchAbortRef.current === reqId) {
        setFetching(false);
      }
    }
  };

  const handleReplaceScreenshotFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await processCoverImageFile(file);
      setRawScreenshotSrc(dataUrl);
      setScreenshotIsDataUrl(true);
      setPanX(0);
      setPanY(0);
      setZoom(1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load that image.');
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!rawScreenshotSrc) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPanX: panX,
      startPanY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    const sens = 220 / Math.max(120, Math.min(rect.width, rect.height) * zoom);
    setPanX(Math.max(-100, Math.min(100, Math.round(st.startPanX - dx * sens))));
    setPanY(Math.max(-100, Math.min(100, Math.round(st.startPanY - dy * sens))));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st && st.pointerId === e.pointerId) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  if (!isOpen) return null;

  const wordCount = countPromptWords(prompt);
  const inPromptTarget = wordCount >= 400 && wordCount <= 500;

  const dirAddedCount = directoryCards.filter((c) => c.status === 'added').length;
  const dirDupCount = directoryCards.filter((c) => c.status === 'duplicate').length;
  const dirPendingCount = directoryCards.filter((c) => c.status === 'submitting').length;

  const handlePublish = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!user) {
      setError('Please sign in with Google to publish.');
      return;
    }

    const cleanTitle = title.trim();
    const cleanSummary = summary.trim();
    const cleanPrompt = prompt.trim();
    const normalizedUrl = normalizeWebsiteUrl(websiteUrl);
    const cleanAuthor = (author.trim() || user.displayName || 'Creator').slice(0, 60);

    if (cleanTitle.length < 2 || cleanTitle.length > 80) {
      setError('Enter a title between 2 and 80 characters.');
      return;
    }
    if (!isValidWebsiteUrl(normalizedUrl)) {
      setError('Enter a valid live link.');
      return;
    }
    if (cleanSummary.length < 10 || cleanSummary.length > 240) {
      setError('Add a short summary (10–240 characters).');
      return;
    }
    if (wordCount < 1) {
      setError('Add a build prompt before publishing.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      let coverImageData: string | undefined;
      let finalMedia: ProjectMediaItem[] | undefined;

      if (rawScreenshotSrc) {
        if (screenshotIsDataUrl) {
          try {
            coverImageData = await renderCroppedCoverDataUrl(rawScreenshotSrc, panX, panY, zoom);
          } catch {
            if (isValidCoverImageData(rawScreenshotSrc)) {
              coverImageData = rawScreenshotSrc;
            }
          }
        } else if (isSafeHttpUrl(rawScreenshotSrc)) {
          finalMedia = [
            {
              id: `cover_ext_${Date.now().toString(36)}`,
              type: 'image' as const,
              url: rawScreenshotSrc.slice(0, 500),
              alt: cleanTitle.slice(0, 120),
              isCover: true,
            },
          ];
        }
      }

      const created = await onSubmit({
        title: cleanTitle,
        category,
        ...(genre.trim() ? { genre: genre.trim().slice(0, 40) } : {}),
        summary: cleanSummary,
        prompt: cleanPrompt,
        promptWords: wordCount,
        promptSource,
        websiteUrl: normalizedUrl,
        authorName: cleanAuthor,
        ...(coverImageData ? { coverImageData } : {}),
        ...(finalMedia && finalMedia.length > 0 ? { media: finalMedia } : {}),
      });

      const projectId = created?.id || cleanTitle;
      const projectCategory = created?.category || category;
      const shareUrl = toAbsoluteUrl(
        getProjectPath({
          id: projectId,
          title: cleanTitle,
          category: projectCategory,
        })
      );

      setPublishedEntry({
        id: projectId,
        title: cleanTitle,
        category: projectCategory,
        websiteUrl: normalizedUrl,
        shareUrl,
      });
      setLinkCopied(false);
      setStep('published');

      setTitle('');
      setGenre('');
      setWebsiteUrl('');
      setSummary('');
      setPrompt('');
      setPromptSource('creator');
      setRawScreenshotSrc(null);
      setScreenshotIsDataUrl(false);
      setPanX(0);
      setPanY(0);
      setZoom(1);
      setFetchWarning('');
    } catch {
      setError('Could not save right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!publishedEntry) return;
    try {
      await navigator.clipboard.writeText(publishedEntry.shareUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2600);
    } catch {
      setError('Could not copy link automatically.');
    }
  };

  const handleCopyCardLink = async (card: DirectoryGameCard) => {
    try {
      await navigator.clipboard.writeText(card.shareUrl);
      setCopiedCardKey(card.key);
      window.setTimeout(() => {
        setCopiedCardKey((curr) => (curr === card.key ? null : curr));
      }, 2200);
    } catch {
      // ignore
    }
  };

  const objPosX = (panX + 100) / 2;
  const objPosY = (panY + 100) / 2;

  const modalWidthClass =
    step === 'directory'
      ? 'max-w-5xl'
      : step === 'review' && (rawScreenshotSrc || screenshotLoading)
        ? 'max-w-4xl'
        : step === 'review'
          ? 'max-w-xl'
          : 'max-w-[460px]';

  const headerTitle =
    step === 'published'
      ? 'Live in Library'
      : step === 'directory'
        ? `${directoryCards.length} Games Found`
        : step === 'review'
          ? 'Review'
          : 'Submit';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/82 backdrop-blur-xl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-modal-title"
      onClick={onClose}
    >
      <div
        className={`w-full ${modalWidthClass} max-h-[94dvh] sm:max-h-[90vh] flex flex-col overflow-hidden rounded-t-[26px] sm:rounded-[26px] bg-[#09090B] border-t sm:border border-white/[0.08] shadow-[0_40px_120px_-24px_rgba(0,0,0,0.95)] animate-modal-enter transition-[max-width] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Minimal 2026 Top Bar */}
        <header className="shrink-0 flex items-center justify-between gap-3 px-6 pt-5 pb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {user && (step === 'review' || step === 'directory') && (
              <button
                type="button"
                onClick={resetAll}
                aria-label="Back"
                className="inline-flex items-center justify-center w-8 h-8 -ml-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/[0.07] transition-colors shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <h2
                id="submit-modal-title"
                className="font-display text-[17px] font-semibold tracking-[-0.025em] text-white leading-none truncate"
              >
                {headerTitle}
              </h2>
              {step === 'directory' && (
                <p className="mt-1 text-[12px] text-white/45 truncate">
                  {dirPendingCount > 0
                    ? `Adding ${dirAddedCount + dirDupCount}/${directoryCards.length}...`
                    : `${dirAddedCount} added${dirDupCount > 0 ? ` · ${dirDupCount} in library` : ''}${directorySkippedCount > 0 ? ` · ${directorySkippedCount} skipped` : ''}`}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user && step === 'review' && (
              <button
                type="submit"
                form="vibezode-publish-form"
                disabled={submitting || fetching}
                className={`inline-flex items-center justify-center gap-1.5 px-4 h-8 text-[12.5px] font-bold rounded-full disabled:opacity-55 disabled:cursor-not-allowed transition-all whitespace-nowrap shrink-0 cursor-pointer ${GOLD_BUTTON_CLASS}`}
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{submitting ? 'Publishing...' : 'Publish to Library'}</span>
              </button>
            )}
            {user && step === 'directory' && (
              <button
                type="button"
                onClick={onClose}
                className={`inline-flex items-center justify-center px-4 h-8 text-[12.5px] font-bold rounded-full transition-all whitespace-nowrap shrink-0 cursor-pointer ${GOLD_BUTTON_CLASS}`}
              >
                View Library
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="inline-flex items-center justify-center w-8 h-8 -mr-1 rounded-full text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain">
          {!user ? (
            <div className="px-6 pb-8 pt-4 space-y-5">
              <p className="text-[14px] text-white/50 leading-relaxed">
                Sign in with Google to paste a link and add games to the library.
              </p>
              {authError && (
                <p className="text-[12.5px] text-rose-400" role="alert">
                  {authError}
                </p>
              )}
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-full bg-white hover:bg-white/90 active:scale-[0.98] text-[#09090B] text-[13.5px] font-semibold disabled:opacity-55 transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
              </button>
            </div>
          ) : step === 'link' ? (
            /* Step 1: Ultra-minimal 2026 single-action URL bar */
            <form
              onSubmit={(e) => void handleFetchDetails(e)}
              className="px-6 pb-7 pt-2 space-y-4"
            >
              <p className="text-[13.5px] text-white/48">
                Paste a game or website link.
              </p>

              <div className="flex items-center gap-2 h-12 pl-4 pr-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.09] focus-within:border-white/25 transition-colors">
                <input
                  id="submit-step1-url"
                  type="text"
                  inputMode="url"
                  autoFocus
                  maxLength={300}
                  value={websiteUrl}
                  onChange={(e) => {
                    setWebsiteUrl(e.target.value);
                    setError('');
                  }}
                  placeholder="https://"
                  aria-label="Enter your game or website link"
                  className="flex-1 min-w-0 bg-transparent text-[14.5px] text-white placeholder:text-white/28 focus:outline-none"
                />

                {!websiteUrl ? (
                  <button
                    type="button"
                    onClick={() => void handlePasteLink()}
                    title="Paste link"
                    aria-label="Paste link"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-white/45 hover:text-white hover:bg-white/[0.07] transition-colors shrink-0 cursor-pointer"
                  >
                    <ClipboardPaste className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setWebsiteUrl('');
                      setError('');
                    }}
                    aria-label="Clear"
                    className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-white/40 hover:text-white transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  type="submit"
                  disabled={fetching}
                  className="inline-flex items-center justify-center gap-1.5 px-4 h-9 rounded-xl bg-white hover:bg-white/90 active:scale-[0.97] text-[#09090B] text-[13px] font-semibold disabled:opacity-60 disabled:cursor-wait transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {fetching ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>Fetch</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>

              {isDuplicate && (
                <p className="text-[12px] text-amber-300/90 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>Already in library.</span>
                </p>
              )}
              {error && (
                <p className="text-[12.5px] text-rose-400" role="alert">
                  {error}
                </p>
              )}
            </form>
          ) : step === 'directory' ? (
            /* Multi-game website results: airy editorial grid */
            <div className="px-6 pb-6 pt-3 space-y-6">
              {fetchWarning && (
                <p className="text-[12.5px] text-amber-300/90">{fetchWarning}</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
                {directoryCards.map((card) => {
                  const isCopied = copiedCardKey === card.key;
                  const safeImg =
                    card.item.imageUrl && isSafeHttpUrl(card.item.imageUrl)
                      ? card.item.imageUrl
                      : undefined;
                  return (
                    <article key={card.key} className="flex flex-col gap-3">
                      <DirectoryCardThumb src={safeImg} title={card.item.title} />

                      <div className="flex flex-col flex-1 gap-1 min-w-0">
                        <h3 className="font-display text-[14.5px] font-semibold text-white leading-snug break-words">
                          {card.item.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-2 text-[12px] text-white/45">
                          <span>{card.item.genre || card.item.category}</span>
                          <span aria-hidden="true">·</span>
                          {card.status === 'submitting' && (
                            <span className="inline-flex items-center gap-1 text-white/75">
                              <Loader2 className="w-3 h-3 animate-spin" />
                              Adding
                            </span>
                          )}
                          {card.status === 'added' && (
                            <span className="text-emerald-400">Added</span>
                          )}
                          {card.status === 'duplicate' && (
                            <span className="text-amber-300">In library</span>
                          )}
                          {card.status === 'error' && (
                            <span className="text-rose-400">Retry</span>
                          )}
                        </div>
                        {card.errorMsg && (
                          <p className="text-[11.5px] text-rose-400">{card.errorMsg}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        {isSafeHref(card.item.websiteUrl) && (
                          <a
                            href={card.item.websiteUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 inline-flex items-center justify-center gap-1.5 h-9 px-3 text-[12.5px] font-semibold rounded-full bg-white hover:bg-white/90 text-[#09090B] transition-colors whitespace-nowrap"
                          >
                            <Play className="w-3 h-3 fill-current shrink-0" />
                            <span>Play</span>
                            <ArrowUpRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleCopyCardLink(card)}
                          aria-label={`Copy link for ${card.item.title}`}
                          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/75 hover:text-white transition-colors shrink-0 cursor-pointer"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        {card.status === 'error' && (
                          <button
                            type="button"
                            onClick={() => void handleRetryDirectoryCard(card.key)}
                            aria-label="Retry"
                            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 shrink-0 cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/[0.07]">
                <span className="text-[12px] text-white/35 truncate">{directorySourceUrl}</span>
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-[12.5px] font-medium text-white/70 hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  New link
                </button>
              </div>
            </div>
          ) : step === 'published' && publishedEntry ? (
            /* Minimal post-publish confirmation */
            <div className="px-6 pb-8 pt-4 space-y-5">
              <div className="space-y-1.5 text-center">
                <div className="w-10 h-10 rounded-full bg-emerald-500/12 text-emerald-400 flex items-center justify-center mx-auto mb-3">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <h3 className="font-display text-[20px] font-semibold tracking-[-0.025em] text-white">
                  {publishedEntry.title}
                </h3>
                <p className="text-[13.5px] text-white/45">
                  Published to your library and Showcase.
                </p>
              </div>

              <div className="flex items-center gap-2 pl-3.5 pr-1.5 h-11 rounded-xl bg-white/[0.035] border border-white/[0.07]">
                <Link2 className="w-3.5 h-3.5 text-white/40 shrink-0" />
                <span className="flex-1 min-w-0 text-[12px] font-mono text-white/75 truncate">
                  {publishedEntry.shareUrl}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyShareLink()}
                  className="inline-flex items-center gap-1 px-2.5 h-8 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[11.5px] font-medium text-white transition-colors shrink-0 cursor-pointer"
                >
                  {linkCopied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <span>Copy</span>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className={`inline-flex items-center justify-center h-10 rounded-full text-[13px] font-bold transition-all cursor-pointer ${GOLD_BUTTON_CLASS}`}
                >
                  View Library
                </button>
                {isSafeHref(publishedEntry.websiteUrl) && (
                  <a
                    href={publishedEntry.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 h-10 rounded-full bg-white hover:bg-white/90 text-[#09090B] text-[13px] font-semibold transition-colors"
                  >
                    <Play className="w-3 h-3 fill-current shrink-0" />
                    <span>Play Game</span>
                  </a>
                )}
              </div>

              <div className="text-center">
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-[12.5px] text-white/40 hover:text-white transition-colors cursor-pointer"
                >
                  Submit another
                </button>
              </div>
            </div>
          ) : (
            /* Step 2: Clean minimal review form */
            <form
              id="vibezode-publish-form"
              onSubmit={(e) => void handlePublish(e)}
              className="px-6 pb-6 pt-3 space-y-5"
            >
              {(error || fetchWarning) && (
                <p
                  className={`text-[12.5px] ${error ? 'text-rose-400' : 'text-amber-300/90'}`}
                  role={error ? 'alert' : undefined}
                >
                  {error || fetchWarning}
                </p>
              )}

              <div
                className={
                  rawScreenshotSrc || screenshotLoading
                    ? 'grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-6 lg:gap-8 items-start'
                    : 'space-y-4'
                }
              >
                {/* Left: Clean Cover Adjuster */}
                {(rawScreenshotSrc || screenshotLoading) && (
                  <div className="space-y-3 lg:sticky lg:top-0">
                    <div
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className="relative aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#111114] border border-white/[0.08] select-none touch-none cursor-grab active:cursor-grabbing"
                    >
                      {screenshotLoading ? (
                        <div className="absolute inset-0 flex items-center justify-center text-white/50">
                          <Loader2 className="w-5 h-5 animate-spin" />
                        </div>
                      ) : rawScreenshotSrc ? (
                        <img
                          src={rawScreenshotSrc}
                          alt={title || 'Cover preview'}
                          draggable={false}
                          style={{
                            objectPosition: `${objPosX}% ${objPosY}%`,
                            transform: `scale(${zoom})`,
                            transformOrigin: `${objPosX}% ${objPosY}%`,
                          }}
                          className="w-full h-full object-cover pointer-events-none"
                        />
                      ) : null}

                      {rawScreenshotSrc && !screenshotLoading && (
                        <span className="pointer-events-none absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-medium text-white/85">
                          Drag to adjust
                        </span>
                      )}
                    </div>

                    {rawScreenshotSrc && !screenshotLoading && (
                      <div className="space-y-2.5">
                        <label className="flex items-center gap-3 text-[12px] text-white/55">
                          <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                          <input
                            type="range"
                            min={1}
                            max={2.5}
                            step={0.05}
                            value={zoom}
                            onChange={(e) => setZoom(parseFloat(e.target.value))}
                            className="flex-1 h-1.5 accent-white cursor-pointer"
                          />
                          <span className="tabular-nums text-white/85 w-9 text-right">
                            {zoom.toFixed(1)}×
                          </span>
                        </label>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => replaceFileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 px-3 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[11.5px] font-medium text-white/80 hover:text-white transition-colors cursor-pointer"
                          >
                            <Upload className="w-3 h-3" />
                            <span>Replace</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setPanX(0);
                              setPanY(0);
                              setZoom(1);
                            }}
                            aria-label="Reset framing"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white/45 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRawScreenshotSrc(null);
                              setScreenshotIsDataUrl(false);
                              setPanX(0);
                              setPanY(0);
                              setZoom(1);
                            }}
                            aria-label="Remove preview"
                            className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white/45 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )}

                    <input
                      ref={replaceFileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      onChange={(e) => void handleReplaceScreenshotFile(e)}
                      className="hidden"
                    />
                  </div>
                )}

                {/* Right: Quiet minimal fields */}
                <div className="space-y-4 min-w-0">
                  <div className="grid sm:grid-cols-2 gap-3.5">
                    <label className="space-y-1.5 block">
                      <span className="text-[12px] font-medium text-white/50">Title</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={title}
                        onChange={(e) => {
                          setTitle(e.target.value);
                          setError('');
                        }}
                        placeholder="Game title"
                        className={FIELD_CLASS}
                      />
                    </label>
                    <label className="space-y-1.5 block">
                      <span className="text-[12px] font-medium text-white/50">Creator</span>
                      <input
                        type="text"
                        maxLength={60}
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        placeholder="Creator name"
                        className={FIELD_CLASS}
                      />
                    </label>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3.5 items-end">
                    <div className="space-y-1.5">
                      <span className="text-[12px] font-medium text-white/50 block">Category</span>
                      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]">
                        {CATEGORIES.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setCategory(cat)}
                            className={`h-8 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap cursor-pointer ${
                              category === cat
                                ? 'bg-white text-[#09090B]'
                                : 'text-white/55 hover:text-white'
                            }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    </div>

                    {category === 'Game' ? (
                      <label className="space-y-1.5 block">
                        <span className="text-[12px] font-medium text-white/50">Genre</span>
                        <input
                          type="text"
                          maxLength={40}
                          list="submit-game-genres"
                          value={genre}
                          onChange={(e) => setGenre(e.target.value)}
                          placeholder="Action, Racing..."
                          className={FIELD_CLASS}
                        />
                        <datalist id="submit-game-genres">
                          {COMMON_GAME_GENRES.map((g) => (
                            <option key={g} value={g} />
                          ))}
                        </datalist>
                      </label>
                    ) : (
                      <div />
                    )}
                  </div>

                  <label className="space-y-1.5 block">
                    <span className="text-[12px] font-medium text-white/50">Summary</span>
                    <input
                      type="text"
                      maxLength={240}
                      value={summary}
                      onChange={(e) => {
                        setSummary(e.target.value);
                        setError('');
                      }}
                      placeholder="Short one-line description"
                      className={FIELD_CLASS}
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="font-medium text-white/50">Prompt</span>
                      <span
                        className={`tabular-nums ${
                          inPromptTarget ? 'text-emerald-400' : 'text-white/40'
                        }`}
                      >
                        {wordCount.toLocaleString()} words
                      </span>
                    </div>
                    <textarea
                      rows={8}
                      value={prompt}
                      onChange={(e) => {
                        setPrompt(e.target.value);
                        setError('');
                      }}
                      placeholder="Build prompt..."
                      className={`${FIELD_CLASS} font-mono text-[12.5px] leading-relaxed resize-y min-h-[164px]`}
                    />
                  </label>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
