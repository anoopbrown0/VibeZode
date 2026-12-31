import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Gamepad2,
  Globe,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  Loader2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { countPromptWords, type ProjectCategory, type ShowcaseProject } from '../data/projects';
import type { PromptSource } from '../data/promptAudit';
import type { SubmitProjectPayload } from './SubmitPromptModal';
import { isSafeHttpUrl, type ProjectMediaItem } from '../lib/media';
import { formatCompactCount } from './ProjectCard';

export interface ExtractedCatalogItem {
  title: string;
  category: ProjectCategory;
  genre: string;
  summary: string;
  prompt: string;
  authorName: string;
  websiteUrl: string;
  imageUrl?: string;
  promptSource: PromptSource;
  playsHint?: number;
}

interface AdminImportTabProps {
  user: User;
  existingProjects: ShowcaseProject[];
  onCreateEntry: (payload: SubmitProjectPayload) => Promise<void>;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

const CATEGORIES: ProjectCategory[] = ['Game', 'App', 'Dashboard'];

function normalizeUrlForDup(raw?: string): string {
  if (!raw) return '';
  try {
    const u = new URL(raw.trim());
    return `${u.hostname.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, '');
  }
}

function buildMediaFromUrl(imageUrl: string | undefined, title: string): ProjectMediaItem[] | undefined {
  if (!imageUrl || !isSafeHttpUrl(imageUrl)) return undefined;
  return [
    {
      id: `cover_imp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      type: 'image',
      url: imageUrl.trim(),
      alt: title.slice(0, 120),
      isCover: true,
    },
  ];
}

export function AdminImportTab({
  user,
  existingProjects,
  onCreateEntry,
  onSuccess,
  onError,
}: AdminImportTabProps) {
  const [mode, setMode] = useState<'single' | 'crawl'>('single');
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState('');
  const [warningMsg, setWarningMsg] = useState('');

  // Single extraction state
  const [singleItem, setSingleItem] = useState<ExtractedCatalogItem | null>(null);

  // Site crawl state
  const [crawlItems, setCrawlItems] = useState<ExtractedCatalogItem[]>([]);
  const [selectedIndexes, setSelectedIndexes] = useState<Set<number>>(new Set());
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);
  const [crawlSource, setCrawlSource] = useState('');

  const existingUrlSet = useMemo(() => {
    const set = new Set<string>();
    for (const p of existingProjects) {
      if (p.websiteUrl) set.add(normalizeUrlForDup(p.websiteUrl));
    }
    return set;
  }, [existingProjects]);

  const isDuplicateUrl = (url: string) => existingUrlSet.has(normalizeUrlForDup(url));

  const callAdminApi = async (endpoint: string, targetUrl: string) => {
    const token = await user.getIdToken();
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ url: targetUrl }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(typeof data.error === 'string' ? data.error : `Request failed (HTTP ${res.status}).`);
    }
    return data;
  };

  const handleExtractSingle = async (autoAdd = false) => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onError('Please enter a game, app, or dashboard link first.');
      return;
    }
    setLoading(true);
    setWarningMsg('');
    onError('');
    try {
      const data = (await callAdminApi('/api/admin/extract-url', trimmed)) as {
        item: ExtractedCatalogItem;
        warning?: string;
      };
      if (data.warning) setWarningMsg(data.warning);
      setSingleItem(data.item);

      if (autoAdd) {
        if (isDuplicateUrl(data.item.websiteUrl)) {
          setWarningMsg('This link is already in the library. Review below before adding a duplicate.');
          return;
        }
        setSaving(true);
        await onCreateEntry({
          title: data.item.title,
          category: data.item.category,
          genre: data.item.genre?.trim() || undefined,
          summary: data.item.summary,
          prompt: data.item.prompt,
          promptWords: countPromptWords(data.item.prompt),
          promptSource: data.item.promptSource,
          websiteUrl: data.item.websiteUrl,
          authorName: data.item.authorName,
          media: buildMediaFromUrl(data.item.imageUrl, data.item.title),
        });
        onSuccess(`Added "${data.item.title}" (${data.item.category}) to the library.`);
        setSingleItem(null);
        setUrlInput('');
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not extract details from that link.');
    } finally {
      setLoading(false);
      setSaving(false);
    }
  };

  const handleSaveSingle = async () => {
    if (!singleItem) return;
    setSaving(true);
    onError('');
    try {
      await onCreateEntry({
        title: singleItem.title,
        category: singleItem.category,
        genre: singleItem.genre?.trim() || undefined,
        summary: singleItem.summary,
        prompt: singleItem.prompt,
        promptWords: countPromptWords(singleItem.prompt),
        promptSource: singleItem.promptSource,
        websiteUrl: singleItem.websiteUrl,
        authorName: singleItem.authorName,
        media: buildMediaFromUrl(singleItem.imageUrl, singleItem.title),
      });
      onSuccess(`Added "${singleItem.title}" (${singleItem.category}) to the library.`);
      setSingleItem(null);
      setUrlInput('');
      setWarningMsg('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setSaving(false);
    }
  };

  const handleCrawlSite = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onError('Please enter a website URL to scan.');
      return;
    }
    setLoading(true);
    setWarningMsg('');
    setCrawlItems([]);
    setSelectedIndexes(new Set());
    setExpandedIdx(null);
    onError('');
    try {
      const data = (await callAdminApi('/api/admin/crawl-site', trimmed)) as {
        sourceUrl: string;
        items: ExtractedCatalogItem[];
        warning?: string;
      };
      setCrawlSource(data.sourceUrl);
      if (data.warning) setWarningMsg(data.warning);
      setCrawlItems(data.items ?? []);
      const autoSelected = new Set<number>();
      (data.items ?? []).forEach((item, idx) => {
        if (!isDuplicateUrl(item.websiteUrl)) {
          autoSelected.add(idx);
        }
      });
      setSelectedIndexes(autoSelected);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not scan that website.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSelectedCrawl = async () => {
    const picks = crawlItems.filter((_item, idx) => selectedIndexes.has(idx));
    if (picks.length === 0) {
      onError('Select at least one item to add.');
      return;
    }
    setSaving(true);
    onError('');
    let added = 0;
    const failedTitles: string[] = [];
    for (let i = 0; i < picks.length; i++) {
      const item = picks[i];
      setSaveProgress(`Adding ${i + 1} / ${picks.length}: ${item.title}...`);
      try {
        await onCreateEntry({
          title: item.title,
          category: item.category,
          genre: item.genre?.trim() || undefined,
          summary: item.summary,
          prompt: item.prompt,
          promptWords: countPromptWords(item.prompt),
          promptSource: item.promptSource,
          websiteUrl: item.websiteUrl,
          authorName: item.authorName,
          media: buildMediaFromUrl(item.imageUrl, item.title),
        });
        added++;
      } catch {
        failedTitles.push(item.title);
      }
    }
    setSaveProgress('');
    setSaving(false);

    if (added > 0) {
      const remaining = crawlItems.filter((_item, idx) => !selectedIndexes.has(idx) || failedTitles.includes(crawlItems[idx].title));
      setCrawlItems(remaining);
      setSelectedIndexes(new Set());
      onSuccess(
        failedTitles.length > 0
          ? `Added ${added} items. ${failedTitles.length} could not be saved: ${failedTitles.join(', ')}.`
          : `Added ${added} popular ${added === 1 ? 'item' : 'items'} to the library.`
      );
    } else {
      onError('Could not add the selected items. Please review their fields and try again.');
    }
  };

  const updateCrawlItem = <K extends keyof ExtractedCatalogItem>(
    idx: number,
    key: K,
    value: ExtractedCatalogItem[K]
  ) => {
    setCrawlItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [key]: value } : it)));
  };

  const categoryIcon = (cat: ProjectCategory) => {
    if (cat === 'Game') return Gamepad2;
    if (cat === 'Dashboard') return LayoutDashboard;
    return LayoutGrid;
  };

  return (
    <div className="space-y-5">
      {/* Mode selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-xl bg-[#040914] border border-white/12">
          <button
            type="button"
            onClick={() => {
              setMode('single');
              setWarningMsg('');
              onError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
              mode === 'single' ? 'bg-[#1D6BFF] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Single Link</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('crawl');
              setWarningMsg('');
              onError('');
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-[12.5px] font-semibold transition-colors ${
              mode === 'crawl' ? 'bg-[#1D6BFF] text-white' : 'text-[#94A3B8] hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>Crawl Website</span>
          </button>
        </div>
        <p className="text-[12px] text-[#94A3B8]">
          {mode === 'single'
            ? 'Paste any game, app, or dashboard link to auto-detect title, summary, prompt, preview & category.'
            : 'Paste a showcase or directory URL to extract its popular games, apps, and dashboards.'}
        </p>
      </div>

      {/* URL input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === 'single') void handleExtractSingle(false);
          else void handleCrawlSite();
        }}
        className="flex flex-col sm:flex-row gap-2.5"
      >
        <div className="relative flex-1 min-w-0">
          {mode === 'single' ? (
            <Link2 className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          ) : (
            <Globe className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          )}
          <input
            type="url"
            required
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder={
              mode === 'single'
                ? 'https://patch.gg/play/creator/game-name'
                : 'https://patch.gg or https://example-showcase.com'
            }
            className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#040914] border border-white/15 text-[13.5px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
          />
        </div>

        <button
          type="submit"
          disabled={loading || saving}
          className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-white hover:bg-[#E2E8F0] text-[#060E1D] text-[13px] font-bold transition-colors disabled:opacity-55 shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
          <span>{loading ? (mode === 'single' ? 'Extracting...' : 'Scanning...') : mode === 'single' ? 'Extract Preview' : 'Scan Website'}</span>
        </button>

        {mode === 'single' && (
          <button
            type="button"
            disabled={loading || saving}
            onClick={() => void handleExtractSingle(true)}
            className="inline-flex items-center justify-center gap-1.5 px-4 h-11 rounded-xl bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[13px] font-bold transition-colors disabled:opacity-55 shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Auto-Add</span>
          </button>
        )}
      </form>

      {warningMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-amber-500/12 border border-amber-400/30 text-[12.5px] text-amber-200">
          {warningMsg}
        </div>
      )}

      {/* Single URL review & save card */}
      {mode === 'single' && singleItem && (
        <div className="rounded-2xl border border-white/12 bg-[#040914]/90 p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#7DD3FC]">
                {(() => {
                  const Icon = categoryIcon(singleItem.category);
                  return <Icon className="w-3.5 h-3.5" />;
                })()}
                Auto-classified: {singleItem.category}
              </span>
              {singleItem.genre && (
                <span className="text-[11.5px] text-[#94A3B8]">· {singleItem.genre}</span>
              )}
              {isDuplicateUrl(singleItem.websiteUrl) && (
                <span className="text-[11.5px] font-semibold text-amber-300">· Already in library</span>
              )}
            </div>
            <a
              href={singleItem.websiteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11.5px] text-[#94A3B8] hover:text-white"
            >
              <span>Open link</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-4">
            <div className="space-y-2">
              <div className="aspect-[16/10] rounded-xl overflow-hidden bg-[#0B1528] border border-white/10 flex items-center justify-center">
                {singleItem.imageUrl ? (
                  <img
                    src={singleItem.imageUrl}
                    alt={singleItem.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-[11px] text-[#64748B]">No preview image found</span>
                )}
              </div>
              <input
                type="url"
                value={singleItem.imageUrl ?? ''}
                onChange={(e) => setSingleItem({ ...singleItem, imageUrl: e.target.value })}
                placeholder="Preview image URL (optional)"
                className="w-full h-9 px-2.5 rounded-lg bg-[#081020] border border-white/15 text-[11.5px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[11.5px] font-semibold text-[#CBD5E1]">Title</span>
                <input
                  type="text"
                  maxLength={80}
                  value={singleItem.title}
                  onChange={(e) => setSingleItem({ ...singleItem, title: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11.5px] font-semibold text-[#CBD5E1]">Category</span>
                <select
                  value={singleItem.category}
                  onChange={(e) =>
                    setSingleItem({ ...singleItem, category: e.target.value as ProjectCategory })
                  }
                  className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-[11.5px] font-semibold text-[#CBD5E1]">Creator</span>
                <input
                  type="text"
                  maxLength={60}
                  value={singleItem.authorName}
                  onChange={(e) => setSingleItem({ ...singleItem, authorName: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11.5px] font-semibold text-[#CBD5E1]">Genre</span>
                <input
                  type="text"
                  maxLength={40}
                  value={singleItem.genre}
                  onChange={(e) => setSingleItem({ ...singleItem, genre: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
                />
              </label>
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-[11.5px] font-semibold text-[#CBD5E1]">Short Description</span>
            <textarea
              rows={2}
              maxLength={240}
              value={singleItem.summary}
              onChange={(e) => setSingleItem({ ...singleItem, summary: e.target.value })}
              className="w-full p-2.5 rounded-lg bg-[#081020] border border-white/15 text-[13px] text-white focus:outline-none focus:border-[#38BDF8]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="font-semibold text-[#CBD5E1]">
                Full Prompt ({singleItem.promptSource === 'creator' ? 'detected from page' : 'generated from page'})
              </span>
              <span className="font-mono text-[#7DD3FC] tabular-nums">
                {countPromptWords(singleItem.prompt)} words
              </span>
            </div>
            <textarea
              rows={7}
              value={singleItem.prompt}
              onChange={(e) => setSingleItem({ ...singleItem, prompt: e.target.value })}
              className="w-full p-2.5 rounded-lg bg-[#081020] border border-white/15 text-[12.5px] font-mono text-white focus:outline-none focus:border-[#38BDF8] resize-y"
            />
          </label>

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setSingleItem(null)}
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-[12.5px] font-semibold"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveSingle()}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[13px] font-bold transition-colors disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>{saving ? 'Adding...' : 'Add to Library'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Website crawl results */}
      {mode === 'crawl' && crawlItems.length > 0 && (
        <div className="space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
            <div className="text-[12.5px] text-[#CBD5E1]">
              Found <strong className="text-white">{crawlItems.length}</strong> popular items from{' '}
              <span className="text-[#7DD3FC]">{crawlSource.replace(/^https?:\/\//, '').split('/')[0]}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSelectedIndexes(
                    selectedIndexes.size === crawlItems.length
                      ? new Set()
                      : new Set(crawlItems.map((_, i) => i))
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[11.5px] font-semibold"
              >
                {selectedIndexes.size === crawlItems.length ? 'Clear all' : 'Select all'}
              </button>
              <button
                type="button"
                disabled={saving || selectedIndexes.size === 0}
                onClick={() => void handleSaveSelectedCrawl()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#1D6BFF] hover:bg-[#2563EB] text-white text-[12px] font-bold disabled:opacity-50"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{saveProgress || `Add Selected (${selectedIndexes.size})`}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {crawlItems.map((item, idx) => {
              const checked = selectedIndexes.has(idx);
              const dup = isDuplicateUrl(item.websiteUrl);
              const expanded = expandedIdx === idx;
              return (
                <div
                  key={`${item.websiteUrl}-${idx}`}
                  className={`rounded-xl border transition-colors ${
                    checked
                      ? 'border-[#38BDF8]/50 bg-[#0A1933]/80'
                      : 'border-white/10 bg-[#040914]/70'
                  }`}
                >
                  <div className="flex items-start gap-3 p-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        setSelectedIndexes((prev) => {
                          const next = new Set(prev);
                          if (next.has(idx)) next.delete(idx);
                          else next.add(idx);
                          return next;
                        });
                      }}
                      className="mt-1.5 w-4 h-4 rounded accent-[#38BDF8] shrink-0 cursor-pointer"
                    />
                    <div className="w-20 h-13 rounded-lg overflow-hidden bg-[#0B1528] border border-white/10 shrink-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-[#64748B]">
                          No img
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[13.5px] text-white truncate">
                          {item.title}
                        </span>
                        <select
                          aria-label={`Category for ${item.title}`}
                          value={item.category}
                          onChange={(e) =>
                            updateCrawlItem(idx, 'category', e.target.value as ProjectCategory)
                          }
                          className="h-6 px-2 rounded-md bg-[#040914] border border-white/20 text-[11px] font-semibold text-[#7DD3FC]"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        {item.playsHint ? (
                          <span className="text-[11px] text-[#FDE68A] font-medium">
                            {formatCompactCount(item.playsHint)} plays
                          </span>
                        ) : null}
                        {dup && (
                          <span className="text-[11px] font-semibold text-amber-300">
                            Already added
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#CBD5E1] line-clamp-2">{item.summary}</p>
                      <div className="flex items-center gap-3 text-[11px] text-[#94A3B8]">
                        <span>{item.authorName}</span>
                        <span>·</span>
                        <span>{countPromptWords(item.prompt)} word prompt</span>
                        <a
                          href={item.websiteUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 hover:text-white"
                        >
                          <span>Link</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedIdx(expanded ? null : idx)}
                      aria-label={expanded ? 'Collapse details' : 'Edit details'}
                      className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 shrink-0"
                    >
                      {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>

                  {expanded && (
                    <div className="px-4 pb-3.5 pt-2 border-t border-white/10 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={item.title}
                          onChange={(e) => updateCrawlItem(idx, 'title', e.target.value)}
                          placeholder="Title"
                          className="h-9 px-3 rounded-lg bg-[#040914] border border-white/15 text-[12.5px] text-white"
                        />
                        <input
                          type="text"
                          value={item.authorName}
                          onChange={(e) => updateCrawlItem(idx, 'authorName', e.target.value)}
                          placeholder="Creator"
                          className="h-9 px-3 rounded-lg bg-[#040914] border border-white/15 text-[12.5px] text-white"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={item.summary}
                        onChange={(e) => updateCrawlItem(idx, 'summary', e.target.value)}
                        placeholder="Short description"
                        className="w-full p-2.5 rounded-lg bg-[#040914] border border-white/15 text-[12.5px] text-white"
                      />
                      <textarea
                        rows={3}
                        value={item.prompt}
                        onChange={(e) => updateCrawlItem(idx, 'prompt', e.target.value)}
                        placeholder="Full prompt"
                        className="w-full p-2.5 rounded-lg bg-[#040914] border border-white/15 text-[12px] font-mono text-white"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
