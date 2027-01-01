import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { isOwnerUser, isValidBannerHttpUrl } from './admin';
import { isValidCoverImageData } from './imageUpload';
import { isSafeHref, slugify } from './slug';
import { EDITORIAL_BLOG_POSTS } from '../data/editorialPosts';
import blogResponsiveGrid from '../assets/images/blog_responsive_grid_1798817401889.jpg';
import blogMultiAgent from '../assets/images/blog_multi_agent_1798817403215.jpg';
import blogContextEng from '../assets/images/blog_context_eng_1798817403761.jpg';
import blogDeployFlow from '../assets/images/blog_deploy_flow_1798817403792.jpg';
import blog3dPrompt from '../assets/images/blog_3d_prompt_1798817403457.jpg';
import blogVibeShip from '../assets/images/blog_vibe_ship_1798817403831.jpg';
import blogArcadeLab from '../assets/images/blog_arcade_lab_1798817418995.jpg';
import blogNeuralPrism from '../assets/images/blog_neural_prism_1798817420049.jpg';
import blogCodeStudio from '../assets/images/blog_code_studio_1798817418903.jpg';
import blogShaderWave from '../assets/images/blog_shader_wave_1798817420280.jpg';

export const BLOG_COLLECTION = 'blogPosts';

export const BLOG_CATEGORIES = [
  'Gaming',
  'AI Games',
  'Vibe Coding',
  'AI Prompts',
  'Tutorials',
  'Trending Games',
  'Indian Games',
  'Creator Stories',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];
export type BlogStatus = 'draft' | 'published' | 'scheduled';

export interface BlogPost {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  tags: string[];
  coverImageUrl?: string;
  coverImageData?: string;
  coverImageAlt?: string;
  authorName: string;
  status: BlogStatus;
  publishedAt?: string;
  scheduledFor?: string;
  readingTimeMinutes: number;
  seoTitle?: string;
  metaDescription?: string;
  relatedGameIds: string[];
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  updatedBy?: string;
  externalUrl?: string;
  sourceName?: string;
}

export interface BlogPostSummary {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: BlogCategory;
  tags: string[];
  coverImage?: string;
  coverImageAlt?: string;
  authorName: string;
  publishedAt?: string;
  readingTimeMinutes: number;
  externalUrl?: string;
  sourceName?: string;
}

export interface BlogPostInput {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: BlogCategory;
  tags?: string[];
  coverImageUrl?: string;
  coverImageData?: string;
  coverImageAlt?: string;
  authorName: string;
  status: BlogStatus;
  publishedAt?: string;
  scheduledFor?: string;
  seoTitle?: string;
  metaDescription?: string;
  relatedGameIds?: string[];
}

export function estimateReadingTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(60, Math.ceil(words / 220)));
}

const FALLBACK_BLOG_COVERS = {
  agents: '/assets/blog/ai-agents.webp',
  debug: '/assets/blog/debugging-context.webp',
  prompts: '/assets/blog/ai-prompts.webp',
  web: '/assets/blog/web-coding.webp',
  tools: '/assets/blog/ai-tools.webp',
  vibe: '/assets/blog/vibe-coding.webp',
  responsiveGrid: blogResponsiveGrid,
  multiAgent: blogMultiAgent,
  contextEng: blogContextEng,
  deployFlow: blogDeployFlow,
  prompt3d: blog3dPrompt,
  vibeShip: blogVibeShip,
  arcadeLab: blogArcadeLab,
  neuralPrism: blogNeuralPrism,
  codeStudio: blogCodeStudio,
  shaderWave: blogShaderWave,
} as const;

export const UNIQUE_BLOG_COVERS: readonly string[] = [
  FALLBACK_BLOG_COVERS.responsiveGrid,
  FALLBACK_BLOG_COVERS.multiAgent,
  FALLBACK_BLOG_COVERS.contextEng,
  FALLBACK_BLOG_COVERS.deployFlow,
  FALLBACK_BLOG_COVERS.prompt3d,
  FALLBACK_BLOG_COVERS.vibeShip,
  FALLBACK_BLOG_COVERS.arcadeLab,
  FALLBACK_BLOG_COVERS.neuralPrism,
  FALLBACK_BLOG_COVERS.codeStudio,
  FALLBACK_BLOG_COVERS.shaderWave,
  FALLBACK_BLOG_COVERS.web,
  FALLBACK_BLOG_COVERS.tools,
  FALLBACK_BLOG_COVERS.agents,
  FALLBACK_BLOG_COVERS.prompts,
  FALLBACK_BLOG_COVERS.vibe,
  FALLBACK_BLOG_COVERS.debug,
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function pickFallbackBlogCoverImage(
  post: {
    id?: string;
    slug?: string;
    title?: string;
    category?: string;
    tags?: string[];
  },
  usedUrls?: Set<string>
): string {
  const hay = `${post.title ?? ''} ${post.category ?? ''} ${(post.tags ?? []).join(' ')}`.toLowerCase();
  let preferred: string = FALLBACK_BLOG_COVERS.vibeShip;
  if (/\b(responsive|mobile|tablet|grid|layout)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.responsiveGrid;
  else if (/\b(multi-agent|planner|workflow)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.multiAgent;
  else if (/\b(context|memory|scope|rules)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.contextEng;
  else if (/\b(deploy|deployment|launch|ship|end-to-end)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.deployFlow;
  else if (/\b(3d|three\.?js|webgl|canvas|shader|island|diorama)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.prompt3d;
  else if (/\b(arcade|joystick|controller|retro|mario|ludo|carrom|chess)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.arcadeLab;
  else if (/\b(prism|gemini|reasoning|research|paper|benchmark|model)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.neuralPrism;
  else if (/\b(agent|agentic|mcp|autonomous)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.agents;
  else if (/\b(debug|bug|security|audit|reverse|terminal)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.debug;
  else if (/\b(prompt|prompting|llm|guide)\b/.test(hay)) preferred = FALLBACK_BLOG_COVERS.prompts;
  else if (/\b(game|games|gaming|gamedev|unity|godot|rpg|web|react|tailwind|css|html|frontend|typescript|javascript)\b/.test(hay)) {
    preferred = FALLBACK_BLOG_COVERS.web;
  } else if (/\b(cursor|claude|chatgpt|codex|copilot|lovable|bolt|v0|windsurf|replit|tool|ide)\b/.test(hay)) {
    preferred = FALLBACK_BLOG_COVERS.tools;
  }

  if (!usedUrls || !usedUrls.has(preferred)) {
    return preferred;
  }

  // Pick a deterministic unused cover so cards never show duplicate banners
  const seed = hashString(post.slug || post.id || post.title || hay);
  const total = UNIQUE_BLOG_COVERS.length;
  for (let offset = 0; offset < total; offset++) {
    const candidate = UNIQUE_BLOG_COVERS[(seed + offset) % total];
    if (!usedUrls.has(candidate)) {
      return candidate;
    }
  }
  return UNIQUE_BLOG_COVERS[seed % total];
}

export function resolvePostCoverImage(
  post: Pick<BlogPost, 'coverImageData' | 'coverImageUrl'> & {
    id?: string;
    slug?: string;
    title?: string;
    category?: string;
    tags?: string[];
  }
): string {
  if (post.coverImageData && isValidCoverImageData(post.coverImageData)) {
    return post.coverImageData;
  }
  if (post.coverImageUrl) {
    if (
      post.coverImageUrl.startsWith('data:image/') ||
      /^(?:\/src)?\/assets\/[a-z0-9/_.-]+\.(?:webp|jpg|jpeg|png)$/i.test(post.coverImageUrl)
    ) {
      return post.coverImageUrl;
    }
    if (isValidBannerHttpUrl(post.coverImageUrl)) {
      return post.coverImageUrl;
    }
  }
  return pickFallbackBlogCoverImage(post);
}

function normalizeDocToPost(id: string, raw: Record<string, unknown>): BlogPost {
  const category = BLOG_CATEGORIES.includes(raw.category as BlogCategory)
    ? (raw.category as BlogCategory)
    : 'Gaming';
  const status: BlogStatus =
    raw.status === 'published' || raw.status === 'scheduled' ? raw.status : 'draft';
  const tags = Array.isArray(raw.tags)
    ? raw.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).slice(0, 8)
    : [];
  const relatedGameIds = Array.isArray(raw.relatedGameIds)
    ? raw.relatedGameIds.filter((g): g is string => typeof g === 'string' && g.trim().length > 0).slice(0, 6)
    : [];

  return {
    id,
    slug: typeof raw.slug === 'string' && raw.slug ? raw.slug : id,
    title: typeof raw.title === 'string' ? raw.title : '',
    excerpt: typeof raw.excerpt === 'string' ? raw.excerpt : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    category,
    tags,
    coverImageUrl: typeof raw.coverImageUrl === 'string' ? raw.coverImageUrl : undefined,
    coverImageData: typeof raw.coverImageData === 'string' ? raw.coverImageData : undefined,
    coverImageAlt: typeof raw.coverImageAlt === 'string' ? raw.coverImageAlt : undefined,
    authorName: typeof raw.authorName === 'string' ? raw.authorName : 'VibeZode Team',
    status,
    publishedAt: typeof raw.publishedAt === 'string' ? raw.publishedAt : undefined,
    scheduledFor: typeof raw.scheduledFor === 'string' ? raw.scheduledFor : undefined,
    readingTimeMinutes:
      typeof raw.readingTimeMinutes === 'number' && Number.isFinite(raw.readingTimeMinutes)
        ? Math.max(1, Math.min(60, Math.round(raw.readingTimeMinutes)))
        : estimateReadingTime(typeof raw.content === 'string' ? raw.content : ''),
    seoTitle: typeof raw.seoTitle === 'string' ? raw.seoTitle : undefined,
    metaDescription: typeof raw.metaDescription === 'string' ? raw.metaDescription : undefined,
    relatedGameIds,
    createdAt: (raw.createdAt as Timestamp | null) ?? null,
    updatedAt: (raw.updatedAt as Timestamp | null) ?? null,
    updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
  };
}

export function toBlogSummary(post: BlogPost): BlogPostSummary {
  return {
    id: post.id,
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    category: post.category,
    tags: post.tags,
    coverImage: resolvePostCoverImage(post),
    coverImageAlt: post.coverImageAlt || post.title,
    authorName: post.authorName,
    publishedAt: post.publishedAt,
    readingTimeMinutes: post.readingTimeMinutes,
  };
}

let cachedPublishedPosts: { ts: number; items: BlogPost[] } | null = null;
let publishedPostsInFlight: Promise<BlogPost[]> | null = null;
const CACHE_TTL_MS = 2 * 60 * 1000;
const FIRESTORE_TIMEOUT_MS = 3500;
const BLOG_SUMMARY_STORAGE_KEY = 'vibezode_blog_summaries_v2';
const LIVE_NEWS_STORAGE_KEY = 'vibezode_live_news_v1';
const STORAGE_MAX_AGE_MS = 60 * 60 * 1000;

function decodeUrlEntities(raw: string): string {
  return raw.replace(/&#0*38;|&#x0*26;|&amp;/gi, '&').trim();
}

function readCachedSummariesFromStorage(key: string): BlogPostSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { ts?: number; items?: BlogPostSummary[] };
    if (!parsed || typeof parsed.ts !== 'number' || !Array.isArray(parsed.items)) return [];
    if (Date.now() - parsed.ts > STORAGE_MAX_AGE_MS) return [];
    return parsed.items;
  } catch {
    return [];
  }
}

function writeCachedSummariesToStorage(key: string, items: BlogPostSummary[]): void {
  if (typeof window === 'undefined') return;
  try {
    // Strip huge base64 data URIs before writing to localStorage
    const lightweight = items.slice(0, 30).map((item) => ({
      ...item,
      ...(item.coverImage && item.coverImage.startsWith('data:') ? { coverImage: undefined } : {}),
    }));
    window.localStorage.setItem(key, JSON.stringify({ ts: Date.now(), items: lightweight }));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallback);
      }
    }, ms);
    promise.then(
      (value) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(value);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          resolve(fallback);
        }
      }
    );
  });
}

function mergeBlogSummaries(
  firestoreSummaries: BlogPostSummary[],
  newsSummaries: BlogPostSummary[],
  maxCount: number
): BlogPostSummary[] {
  const seen = new Set<string>();
  const merged: BlogPostSummary[] = [];
  const pushUnique = (item: BlogPostSummary) => {
    const key = `slug:${item.slug.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(item);
  };
  for (const item of firestoreSummaries) pushUnique(item);
  for (const item of newsSummaries) pushUnique(item);
  for (const guide of EDITORIAL_BLOG_POSTS) pushUnique(toBlogSummary(guide));
  return merged.slice(0, maxCount);
}

export function invalidateBlogCache(): void {
  cachedPublishedPosts = null;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(BLOG_SUMMARY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function getInstantBlogFeedSummaries(
  maxCount = 50
): { items: BlogPostSummary[]; liveCount: number; updatedAt: string | null } {
  const fsSummaries = cachedPublishedPosts
    ? cachedPublishedPosts.items.map(toBlogSummary)
    : readCachedSummariesFromStorage(BLOG_SUMMARY_STORAGE_KEY);
  const newsSummaries = cachedLiveNewsClient
    ? cachedLiveNewsClient.items
    : readCachedSummariesFromStorage(LIVE_NEWS_STORAGE_KEY);
  return {
    items: mergeBlogSummaries(fsSummaries, newsSummaries, maxCount),
    liveCount: newsSummaries.length,
    updatedAt: cachedLiveNewsClient?.updatedAt ?? null,
  };
}

export async function fetchPublishedBlogPosts(maxCount = 50): Promise<BlogPost[]> {
  if (cachedPublishedPosts && Date.now() - cachedPublishedPosts.ts < CACHE_TTL_MS) {
    return cachedPublishedPosts.items.slice(0, maxCount);
  }
  if (!publishedPostsInFlight) {
    const task = (async () => {
      try {
        const q = query(
          collection(db, BLOG_COLLECTION),
          where('status', '==', 'published'),
          limit(Math.min(maxCount, 60))
        );
        const snap = await getDocs(q);
        const items = snap.docs
          .map((d) => normalizeDocToPost(d.id, d.data() as Record<string, unknown>))
          .sort((a, b) => {
            const ta = a.publishedAt ? Date.parse(a.publishedAt) : (a.updatedAt?.toMillis?.() ?? 0);
            const tb = b.publishedAt ? Date.parse(b.publishedAt) : (b.updatedAt?.toMillis?.() ?? 0);
            return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
          });
        cachedPublishedPosts = { ts: Date.now(), items };
        writeCachedSummariesToStorage(BLOG_SUMMARY_STORAGE_KEY, items.map(toBlogSummary));
        return items;
      } catch (err) {
        console.warn('Could not load published blog posts:', err);
        return cachedPublishedPosts?.items ?? [];
      }
    })().finally(() => {
      publishedPostsInFlight = null;
    });
    publishedPostsInFlight = task;
  }
  const result = await withTimeout(
    publishedPostsInFlight,
    FIRESTORE_TIMEOUT_MS,
    cachedPublishedPosts?.items ?? []
  );
  return result.slice(0, maxCount);
}

let cachedLiveNewsClient: {
  ts: number;
  items: BlogPostSummary[];
  posts: BlogPost[];
  updatedAt: string | null;
} | null = null;
let liveNewsClientInFlight: Promise<{
  items: BlogPostSummary[];
  posts: BlogPost[];
  updatedAt: string | null;
}> | null = null;
const LIVE_NEWS_CLIENT_TTL_MS = 15 * 60 * 1000;

export async function fetchLiveAiNews(
  forceRefresh = false
): Promise<{ items: BlogPostSummary[]; posts: BlogPost[]; updatedAt: string | null }> {
  if (!forceRefresh && cachedLiveNewsClient && Date.now() - cachedLiveNewsClient.ts < LIVE_NEWS_CLIENT_TTL_MS) {
    return {
      items: cachedLiveNewsClient.items,
      posts: cachedLiveNewsClient.posts,
      updatedAt: cachedLiveNewsClient.updatedAt,
    };
  }
  if (!forceRefresh && liveNewsClientInFlight) {
    return liveNewsClientInFlight;
  }
  const run = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(`/api/blog/news${forceRefresh ? '?refresh=1' : ''}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (!resp.ok) return cachedLiveNewsClient ?? { items: [], posts: [], updatedAt: null };
      const data = (await resp.json()) as { items?: unknown[]; updatedAt?: string };
      const parsed: BlogPostSummary[] = [];
      const parsedPosts: BlogPost[] = [];
      for (const raw of Array.isArray(data.items) ? data.items : []) {
        if (!raw || typeof raw !== 'object') continue;
        const item = raw as Record<string, unknown>;
        const externalUrl = typeof item.externalUrl === 'string' ? decodeUrlEntities(item.externalUrl) : '';
        const title = typeof item.title === 'string' ? item.title.trim() : '';
        if (!title) continue;
        const safeExternal =
          externalUrl && isSafeHref(externalUrl) && /^https?:\/\//i.test(externalUrl)
            ? externalUrl
            : undefined;
        const catRaw = item.category as BlogCategory;
        const category: BlogCategory = BLOG_CATEGORIES.includes(catRaw) ? catRaw : 'AI Games';
        const rawCover =
          typeof item.coverImage === 'string' &&
          (/^\/assets\/blog\/[a-z0-9-]+\.webp$/i.test(item.coverImage) || /^https:\/\//i.test(item.coverImage))
            ? decodeUrlEntities(item.coverImage)
            : undefined;
        const sourceName = typeof item.sourceName === 'string' ? item.sourceName : 'AI News';
        const slug = slugify(typeof item.slug === 'string' && item.slug ? item.slug : title) || `news-${parsed.length}`;
        const id = typeof item.id === 'string' ? item.id : `news-${parsed.length}`;
        const excerpt = typeof item.excerpt === 'string' ? item.excerpt : '';
        const tags = Array.isArray(item.tags)
          ? item.tags.filter((t): t is string => typeof t === 'string').slice(0, 6)
          : ['AI News'];
        const cover = rawCover || pickFallbackBlogCoverImage({ title, category, tags });
        const publishedAt = typeof item.publishedAt === 'string' ? item.publishedAt : undefined;
        const readingTimeMinutes =
          typeof item.readingTimeMinutes === 'number' && Number.isFinite(item.readingTimeMinutes)
            ? item.readingTimeMinutes
            : 3;
        const content =
          typeof item.content === 'string' && item.content.trim().length > 0
            ? item.content
            : `## Summary\n\n${excerpt || `Latest coverage from ${sourceName} on AI, prompting, and gaming.`}${safeExternal ? `\n\n[View original reference](${safeExternal})` : ''}`;

        parsed.push({
          id,
          slug,
          title,
          excerpt,
          category,
          tags,
          coverImage: cover,
          coverImageAlt: typeof item.coverImageAlt === 'string' ? item.coverImageAlt : title,
          authorName: sourceName,
          sourceName,
          publishedAt,
          readingTimeMinutes,
        });

        parsedPosts.push({
          id,
          slug,
          title,
          excerpt,
          content,
          category,
          tags,
          ...(cover ? { coverImageUrl: cover } : {}),
          coverImageAlt: typeof item.coverImageAlt === 'string' ? item.coverImageAlt : title,
          authorName: sourceName,
          status: 'published',
          publishedAt,
          readingTimeMinutes,
          seoTitle: title.slice(0, 100),
          metaDescription: excerpt.slice(0, 180),
          relatedGameIds: [],
          ...(safeExternal ? { externalUrl: safeExternal } : {}),
          sourceName,
        });
      }
      const updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : null;
      cachedLiveNewsClient = { ts: Date.now(), items: parsed, posts: parsedPosts, updatedAt };
      if (parsed.length > 0) {
        writeCachedSummariesToStorage(LIVE_NEWS_STORAGE_KEY, parsed);
      }
      return { items: parsed, posts: parsedPosts, updatedAt };
    } catch {
      return cachedLiveNewsClient ?? { items: [], posts: [], updatedAt: null };
    }
  })();
  if (!forceRefresh) {
    liveNewsClientInFlight = run.finally(() => {
      liveNewsClientInFlight = null;
    });
    return liveNewsClientInFlight;
  }
  return run;
}

export async function fetchBlogFeedSummaries(
  maxCount = 50,
  options?: {
    includeNews?: boolean;
    forceRefresh?: boolean;
    onUpdate?: (result: { items: BlogPostSummary[]; liveCount: number; updatedAt: string | null }) => void;
  }
): Promise<{ items: BlogPostSummary[]; liveCount: number; updatedAt: string | null }> {
  const includeNews = options?.includeNews ?? true;
  const onUpdate = options?.onUpdate;

  let fsSummaries: BlogPostSummary[] = cachedPublishedPosts
    ? cachedPublishedPosts.items.map(toBlogSummary)
    : readCachedSummariesFromStorage(BLOG_SUMMARY_STORAGE_KEY);
  let newsSummaries: BlogPostSummary[] = cachedLiveNewsClient
    ? cachedLiveNewsClient.items
    : readCachedSummariesFromStorage(LIVE_NEWS_STORAGE_KEY);
  let updatedAt: string | null = cachedLiveNewsClient?.updatedAt ?? null;

  const emit = () => {
    const res = {
      items: mergeBlogSummaries(fsSummaries, newsSummaries, maxCount),
      liveCount: newsSummaries.length,
      updatedAt,
    };
    onUpdate?.(res);
    return res;
  };

  const fsTask = fetchPublishedBlogPosts(maxCount).then((posts) => {
    fsSummaries = posts.map(toBlogSummary);
    emit();
  });
  const newsTask = includeNews
    ? fetchLiveAiNews(Boolean(options?.forceRefresh)).then((res) => {
        if (res.items.length > 0 || newsSummaries.length === 0) {
          newsSummaries = res.items;
        }
        updatedAt = res.updatedAt ?? updatedAt;
        emit();
      })
    : Promise.resolve();

  await Promise.all([fsTask, newsTask]);
  return {
    items: mergeBlogSummaries(fsSummaries, newsSummaries, maxCount),
    liveCount: newsSummaries.length,
    updatedAt,
  };
}

export async function fetchFullBlogArticle(slug: string): Promise<{
  content: string;
  readingTimeMinutes: number;
  externalUrl?: string;
  sourceName?: string;
  fullLoaded: boolean;
} | null> {
  const clean = slugify(slug);
  if (!clean) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const resp = await fetch(`/api/blog/article?slug=${encodeURIComponent(clean)}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      content?: unknown;
      readingTimeMinutes?: unknown;
      externalUrl?: unknown;
      sourceName?: unknown;
      fullLoaded?: unknown;
    };
    if (typeof data.content !== 'string' || data.content.trim().length === 0) return null;
    const ext = typeof data.externalUrl === 'string' ? decodeUrlEntities(data.externalUrl) : '';
    const safeExt = ext && isSafeHref(ext) && /^https?:\/\//i.test(ext) ? ext : undefined;
    return {
      content: data.content,
      readingTimeMinutes:
        typeof data.readingTimeMinutes === 'number' && Number.isFinite(data.readingTimeMinutes)
          ? data.readingTimeMinutes
          : estimateReadingTime(data.content),
      externalUrl: safeExt,
      sourceName: typeof data.sourceName === 'string' ? data.sourceName : undefined,
      fullLoaded: Boolean(data.fullLoaded),
    };
  } catch {
    return null;
  }
}

export async function fetchPublishedBlogPostBySlug(slug: string): Promise<BlogPost | null> {
  const clean = slugify(slug);
  if (!clean) return null;
  if (cachedPublishedPosts) {
    const hit = cachedPublishedPosts.items.find((p) => p.slug === clean || p.id === clean);
    if (hit) return hit;
  }
  try {
    const snap = await getDoc(doc(db, BLOG_COLLECTION, clean));
    if (snap.exists()) {
      const post = normalizeDocToPost(snap.id, snap.data() as Record<string, unknown>);
      if (post.status === 'published') return post;
    }
  } catch (err) {
    console.warn(`Could not load blog post "${clean}":`, err);
  }
  const editorialHit = EDITORIAL_BLOG_POSTS.find((p) => p.slug === clean || p.id === clean);
  if (editorialHit) return editorialHit;
  const liveRes = await fetchLiveAiNews(false);
  return liveRes.posts.find((p) => p.slug === clean || p.id === clean) ?? null;
}

export async function fetchAllBlogPostsForAdmin(user: User): Promise<BlogPost[]> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can manage blog articles.');
  }
  try {
    const q = query(collection(db, BLOG_COLLECTION), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => normalizeDocToPost(d.id, d.data() as Record<string, unknown>))
      .sort((a, b) => {
        const ta = a.updatedAt?.toMillis?.() ?? (a.publishedAt ? Date.parse(a.publishedAt) : 0);
        const tb = b.updatedAt?.toMillis?.() ?? (b.publishedAt ? Date.parse(b.publishedAt) : 0);
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, BLOG_COLLECTION);
  }
}

export async function saveBlogPost(
  user: User,
  input: BlogPostInput,
  existingPost?: BlogPost | null
): Promise<BlogPost> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can save blog articles.');
  }
  const slug = slugify(input.slug || input.title);
  if (!slug || slug.length < 2 || slug.length > 100) {
    throw new Error('URL slug must be 2–100 lowercase letters, numbers, or hyphens.');
  }
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error('Title must be between 3 and 140 characters.');
  }
  const excerpt = input.excerpt.trim();
  if (excerpt.length < 10 || excerpt.length > 300) {
    throw new Error('Excerpt must be between 10 and 300 characters.');
  }
  const content = input.content.trim();
  if (content.length < 10 || content.length > 40000) {
    throw new Error('Article content must be between 10 and 40,000 characters.');
  }
  const authorName = input.authorName.trim();
  if (authorName.length < 1 || authorName.length > 80) {
    throw new Error('Author name must be between 1 and 80 characters.');
  }
  const tags = (input.tags ?? [])
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 8);
  const relatedGameIds = (input.relatedGameIds ?? [])
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, 6);

  const payload: Record<string, unknown> = {
    slug,
    title,
    excerpt,
    content,
    category: BLOG_CATEGORIES.includes(input.category) ? input.category : 'Gaming',
    tags,
    authorName,
    status: input.status,
    readingTimeMinutes: estimateReadingTime(content),
    relatedGameIds,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
    createdAt: existingPost?.createdAt ?? serverTimestamp(),
  };

  if (input.coverImageUrl?.trim()) {
    const cleanUrl = input.coverImageUrl.trim();
    if (!isValidBannerHttpUrl(cleanUrl)) {
      throw new Error('Cover image URL must start with http:// or https://.');
    }
    payload.coverImageUrl = cleanUrl;
  }
  if (input.coverImageData) {
    if (!isValidCoverImageData(input.coverImageData)) {
      throw new Error('Uploaded cover image failed validation.');
    }
    payload.coverImageData = input.coverImageData;
  }
  if (input.coverImageAlt?.trim()) {
    payload.coverImageAlt = input.coverImageAlt.trim().slice(0, 160);
  }
  if (input.seoTitle?.trim()) {
    payload.seoTitle = input.seoTitle.trim().slice(0, 100);
  }
  if (input.metaDescription?.trim()) {
    payload.metaDescription = input.metaDescription.trim().slice(0, 200);
  }
  if (input.status === 'published') {
    payload.publishedAt =
      input.publishedAt?.trim() || existingPost?.publishedAt || new Date().toISOString();
  } else if (input.publishedAt?.trim()) {
    payload.publishedAt = input.publishedAt.trim().slice(0, 40);
  }
  if (input.status === 'scheduled' && input.scheduledFor?.trim()) {
    payload.scheduledFor = input.scheduledFor.trim().slice(0, 40);
  }

  const path = `${BLOG_COLLECTION}/${slug}`;
  try {
    await setDoc(doc(db, BLOG_COLLECTION, slug), payload);
    invalidateBlogCache();
    return normalizeDocToPost(slug, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBlogPost(user: User, postId: string): Promise<void> {
  if (!isOwnerUser(user)) {
    throw new Error('Only the verified site owner can delete blog articles.');
  }
  const clean = slugify(postId);
  const path = `${BLOG_COLLECTION}/${clean}`;
  try {
    await deleteDoc(doc(db, BLOG_COLLECTION, clean));
    invalidateBlogCache();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function formatBlogDate(iso?: string): string {
  if (!iso) return '';
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  return new Date(ts).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
