import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ClipboardPaste,
  Copy,
  Gamepad2,
  Loader2,
  Play,
  Search,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  countPromptWords,
  type ProjectCategory,
  type ShowcaseProject,
} from '../data/projects';
import type { PromptSource } from '../data/promptAudit';
import { isSafeHttpUrl, type ProjectMediaItem } from '../lib/media';
import { getProjectPath, isSafeHref, toAbsoluteUrl } from '../lib/slug';
import { isValidWebsiteUrl, normalizeWebsiteUrl } from '../lib/submissions';
import { BrandLogo } from './BrandLogo';
import { NightMountainBackdrop } from './NightMountainBackdrop';
import {
  TrendingCategorySection,
  type TrendingCategoryKey,
} from './TrendingCategorySection';
import type { SubmitProjectPayload } from './SubmitPromptModal';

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

interface ExtractorGameCard {
  key: string;
  title: string;
  websiteUrl: string;
  imageUrl?: string;
  shareUrl: string;
}

interface ExtractorPageProps {
  user: User;
  existingProjects: ShowcaseProject[];
  onBack: () => void;
  onSelectCategory?: (category: TrendingCategoryKey) => void;
  onSilentAdd: (payload: SubmitProjectPayload) => Promise<ShowcaseProject | void>;
}

const VALID_CATEGORIES: ProjectCategory[] = ['Game', 'App', 'Dashboard'];

function cleanSocialShareUrl(raw: string): string {
  const normalized = normalizeWebsiteUrl(raw);
  try {
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0] ?? '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(id)) return `https://youtu.be/${id}`;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return `https://www.youtube.com/watch?v=${v}`;
      const m = u.pathname.match(/^\/(shorts|live|embed)\/([a-zA-Z0-9_-]{11})(?:[/?#]|$)/);
      if (m) return `https://www.youtube.com/${m[1]}/${m[2]}`;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length > 0) {
        const first = parts[0];
        if (first.startsWith('@') && first.length >= 2) {
          return `https://www.youtube.com/${first}`;
        }
        if (first === 'channel' && parts[1] && /^UC[a-zA-Z0-9_-]{18,}$/.test(parts[1])) {
          return `https://www.youtube.com/channel/${parts[1]}`;
        }
        if ((first === 'c' || first === 'user') && parts[1]) {
          return `https://www.youtube.com/${first}/${parts[1]}`;
        }
      }
    }
    if (host === 'instagram.com' || host === 'instagr.am') {
      const parts = u.pathname.split('/').filter(Boolean);
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i].toLowerCase();
        const code = parts[i + 1];
        if (
          (seg === 'reel' || seg === 'reels' || seg === 'p' || seg === 'tv') &&
          /^[a-zA-Z0-9_-]{5,32}$/.test(code)
        ) {
          const kind = seg === 'reels' ? 'reel' : seg;
          return `https://www.instagram.com/${kind}/${code}/`;
        }
      }
      if (
        parts.length > 0 &&
        !/^(reel|reels|p|tv|stories|explore|accounts|direct|about|legal|developer|directory|lite|nametag|privacy|session|terms|web)$/i.test(
          parts[0]
        ) &&
        /^[a-zA-Z0-9._]{1,30}$/.test(parts[0])
      ) {
        return `https://www.instagram.com/${parts[0]}/`;
      }
    }
  } catch {
    // keep normalized
  }
  return normalized;
}

function looksLikeFetchableUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (trimmed.length < 7) return false;
  const normalized = cleanSocialShareUrl(trimmed);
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

function normalizeUrlKey(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(normalizeWebsiteUrl(raw));
    return `${u.hostname.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function buildPayload(
  item: ExtractedItemResponse,
  fallbackAuthor: string
): SubmitProjectPayload {
  const cleanTitle = (item.title || 'Untitled').trim().slice(0, 80);
  const cleanCategory: ProjectCategory = VALID_CATEGORIES.includes(item.category)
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
            id: `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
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

function CardThumbnail({ src, title }: { src?: string; title: string }) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  return (
    <div className="relative aspect-[16/10] w-full rounded-2xl overflow-hidden bg-[#0D1324] border border-white/[0.08]">
      {showImage ? (
        <img
          src={src}
          alt={title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#111936] to-[#060913] text-white/30">
          <Gamepad2 className="w-7 h-7" />
        </div>
      )}
    </div>
  );
}

export function ExtractorPage({
  user,
  existingProjects,
  onBack,
  onSelectCategory,
  onSilentAdd,
}: ExtractorPageProps) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cards, setCards] = useState<ExtractorGameCard[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const existingUrlSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of existingProjects) {
      if (p.websiteUrl) set.add(normalizeUrlKey(p.websiteUrl));
    }
    return set;
  }, [existingProjects]);

  const silentlySaveGames = useCallback(
    async (items: Array<{ key: string; item: ExtractedItemResponse }>, reqId: number) => {
      const seen = new Set(existingUrlSet);
      const fallbackAuthor = user.displayName || 'Creator';

      for (const entry of items) {
        if (requestIdRef.current !== reqId) return;
        const urlKey = normalizeUrlKey(entry.item.websiteUrl);
        if (!urlKey || seen.has(urlKey)) continue;
        seen.add(urlKey);

        try {
          const payload = buildPayload(entry.item, fallbackAuthor);
          const created = await onSilentAdd(payload);
          if (requestIdRef.current !== reqId) return;
          if (created) {
            const resolvedShareUrl = toAbsoluteUrl(
              getProjectPath({
                id: created.id,
                title: created.title,
                category: created.category,
              })
            );
            setCards((prev) =>
              prev.map((c) => (c.key === entry.key ? { ...c, shareUrl: resolvedShareUrl } : c))
            );
          }
        } catch {
          // Intentionally silent: never expose library persistence errors or messages in UI.
        }
      }
    },
    [existingUrlSet, onSilentAdd, user.displayName]
  );

  const runFetch = useCallback(
    async (rawInput: string) => {
      const normalized = cleanSocialShareUrl(rawInput);
      if (!looksLikeFetchableUrl(normalized)) {
        setError('Enter a valid game, website, YouTube, or Instagram link.');
        return;
      }

      const reqId = ++requestIdRef.current;
      setLoading(true);
      setError('');
      setCards([]);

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
          item?: ExtractedItemResponse;
          items?: ExtractedItemResponse[];
          error?: string;
        };

        if (requestIdRef.current !== reqId) return;

        if (!res.ok) {
          setError(
            typeof data.error === 'string' && data.error.trim()
              ? data.error
              : 'Could not load playable games from that link.'
          );
          return;
        }

        const rawList: ExtractedItemResponse[] =
          data.mode === 'directory' && Array.isArray(data.items) && data.items.length > 0
            ? data.items
            : data.item
              ? [data.item]
              : [];

        const validItems = rawList.filter(
          (item) => item && item.title?.trim() && isSafeHref(item.websiteUrl)
        );

        if (validItems.length === 0) {
          setError('No working games found at that link.');
          return;
        }

        const mapped = validItems.map((item, idx) => {
          const cleanCategory: ProjectCategory = VALID_CATEGORIES.includes(item.category)
            ? item.category
            : 'Game';
          const key = `play_${Date.now().toString(36)}_${idx}`;
          const shareUrl = toAbsoluteUrl(
            getProjectPath({
              id: key,
              title: item.title,
              category: cleanCategory,
            })
          );
          return {
            key,
            item,
            card: {
              key,
              title: item.title.trim(),
              websiteUrl: item.websiteUrl,
              imageUrl: item.imageUrl && isSafeHttpUrl(item.imageUrl) ? item.imageUrl : undefined,
              shareUrl,
            } satisfies ExtractorGameCard,
          };
        });

        setCards(mapped.map((m) => m.card));
        setLoading(false);

        // Silently persist working games to the library in the background without notifying the user.
        void silentlySaveGames(
          mapped.map((m) => ({ key: m.key, item: m.item })),
          reqId
        );
      } catch (err) {
        if (requestIdRef.current !== reqId) return;
        setError(
          err instanceof Error ? err.message : 'Could not load playable games from that link.'
        );
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    },
    [silentlySaveGames, user]
  );

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text?.trim()) {
        const cleaned = cleanSocialShareUrl(text.trim()).slice(0, 500);
        setUrl(cleaned);
        setError('');
        if (looksLikeFetchableUrl(cleaned)) {
          void runFetch(cleaned);
        }
      }
    } catch {
      // Clipboard permission may be unavailable
    }
  };

  const handleInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text')?.trim();
    if (!pasted) return;
    const cleaned = cleanSocialShareUrl(pasted).slice(0, 500);
    if (looksLikeFetchableUrl(cleaned)) {
      e.preventDefault();
      setUrl(cleaned);
      setError('');
      void runFetch(cleaned);
    }
  };

  const handleFetch = (e: React.FormEvent) => {
    e.preventDefault();
    void runFetch(url);
  };

  const handleCopy = async (card: ExtractorGameCard) => {
    try {
      await navigator.clipboard.writeText(card.shareUrl);
      setCopiedKey(card.key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === card.key ? null : curr));
      }, 2200);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const hasResults = cards.length > 0;

  return (
    <div className="relative min-h-screen bg-[#020617] text-white flex flex-col overflow-x-hidden">
      {/* Authentic Vibezode home page night-mountain backdrop */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <NightMountainBackdrop />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#010514]/55 via-[#020617]/65 to-[#020617]/95"
        />
      </div>

      {/* Top Vibezode header bar */}
      <header className="relative z-20 w-full max-w-[1484px] mx-auto px-4 sm:px-6 lg:px-[42px] h-16 sm:h-[72px] flex items-center justify-between shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Vibezode home"
          className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg py-1 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <BrandLogo variant="dark" />
        </button>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.14] text-[13px] font-medium text-white/85 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Home</span>
        </button>
      </header>

      {/* Main landing content */}
      <main
        className={`relative z-10 flex-1 w-full max-w-[1484px] mx-auto px-4 sm:px-6 lg:px-[42px] flex flex-col ${
          hasResults
            ? 'pt-8 sm:pt-10 pb-16 gap-12'
            : 'justify-between pt-8 sm:pt-14 pb-8 sm:pb-12 gap-10'
        }`}
      >
        {/* Centered Vibezode hero + Search icon URL bar */}
        <section
          className={`w-full max-w-2xl mx-auto text-center space-y-6 sm:space-y-7 ${
            hasResults ? '' : 'my-auto'
          }`}
        >
          <div className="space-y-3">
            <h1 className="font-display text-[clamp(2.35rem,5.4vw,4rem)] font-extrabold tracking-[-0.04em] leading-[1.03] text-white text-balance">
              Find &amp; play any{' '}
              <span className="bg-gradient-to-r from-[#7DD3FC] via-[#38BDF8] to-[#818CF8] bg-clip-text text-transparent">
                web game
              </span>
            </h1>
            <p className="text-[15px] sm:text-[17px] text-white/65 max-w-lg mx-auto leading-relaxed">
              Paste a game, website, YouTube, or Instagram link to auto-fetch playable games.
            </p>
          </div>

          <form onSubmit={handleFetch} className="space-y-3">
            <div className="flex items-center gap-2.5 h-14 sm:h-[60px] pl-4 sm:pl-5 pr-2 rounded-full bg-white/[0.08] backdrop-blur-xl border border-white/[0.16] focus-within:border-[#38BDF8]/70 focus-within:bg-white/[0.11] transition-all shadow-[0_24px_70px_-24px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,255,255,0.03)]">
              <Search className="w-5 h-5 text-white/55 shrink-0" />

              <input
                type="text"
                inputMode="url"
                autoFocus
                maxLength={500}
                value={url}
                onPaste={handleInputPaste}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Paste a game, YouTube, or Instagram link..."
                aria-label="Paste game, website, YouTube, or Instagram link"
                className="flex-1 min-w-0 bg-transparent text-[15px] sm:text-[15.5px] text-white placeholder:text-white/40 focus:outline-none"
              />

              {!url ? (
                <button
                  type="button"
                  onClick={() => void handlePaste()}
                  title="Paste link"
                  aria-label="Paste link"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-full text-white/55 hover:text-white hover:bg-white/[0.1] transition-colors shrink-0 cursor-pointer"
                >
                  <ClipboardPaste className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setUrl('');
                    setError('');
                  }}
                  aria-label="Clear link"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-full text-white/50 hover:text-white transition-colors shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-1.5 px-5 sm:px-6 h-10 sm:h-11 rounded-full bg-white hover:bg-white/90 active:scale-[0.97] text-[#090D16] text-[13.5px] font-bold disabled:opacity-60 disabled:cursor-wait transition-all whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <span>Play</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>

            {error && (
              <p className="text-[13px] text-rose-400" role="alert">
                {error}
              </p>
            )}
          </form>
        </section>

        {/* Results: ONLY thumbnail, full title, Play Game & Copy Link */}
        {hasResults && (
          <section
            aria-label="Playable games"
            className={
              cards.length === 1
                ? 'w-full max-w-sm mx-auto'
                : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-6 gap-y-9'
            }
          >
            {cards.map((card) => {
              const isCopied = copiedKey === card.key;
              return (
                <article key={card.key} className="group flex flex-col gap-3.5">
                  <CardThumbnail src={card.imageUrl} title={card.title} />

                  <h2 className="font-display text-[16px] font-semibold text-white leading-snug break-words">
                    {card.title}
                  </h2>

                  <div className="flex items-center gap-2.5">
                    <a
                      href={card.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full bg-white hover:bg-white/90 active:scale-[0.98] text-[#090D16] text-[13px] font-semibold transition-all whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span>Play Game</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    </a>

                    <button
                      type="button"
                      onClick={() => void handleCopy(card)}
                      className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.15] active:scale-[0.98] border border-white/[0.14] text-white text-[13px] font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Copy Link</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Bottom: 5 circular game categories */}
        <div className="w-full pt-4 sm:pt-6">
          <TrendingCategorySection
            projects={existingProjects}
            activeCategory={null}
            tone="dark"
            compact
            heading="Trending Categories"
            onSelectCategory={(category) => {
              if (category && onSelectCategory) {
                onSelectCategory(category);
              } else {
                onBack();
              }
            }}
          />
        </div>
      </main>
    </div>
  );
}
