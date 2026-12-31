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
import { slugify } from './slug';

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

export function resolvePostCoverImage(post: Pick<BlogPost, 'coverImageData' | 'coverImageUrl'>): string | undefined {
  if (post.coverImageData && isValidCoverImageData(post.coverImageData)) {
    return post.coverImageData;
  }
  if (post.coverImageUrl && isValidBannerHttpUrl(post.coverImageUrl)) {
    return post.coverImageUrl;
  }
  return undefined;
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
const CACHE_TTL_MS = 60_000;

export function invalidateBlogCache(): void {
  cachedPublishedPosts = null;
}

export async function fetchPublishedBlogPosts(maxCount = 50): Promise<BlogPost[]> {
  if (cachedPublishedPosts && Date.now() - cachedPublishedPosts.ts < CACHE_TTL_MS) {
    return cachedPublishedPosts.items.slice(0, maxCount);
  }
  try {
    const q = query(
      collection(db, BLOG_COLLECTION),
      where('status', '==', 'published'),
      limit(Math.min(maxCount, 100))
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
    return items.slice(0, maxCount);
  } catch (err) {
    console.warn('Could not load published blog posts:', err);
    return [];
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
    if (!snap.exists()) return null;
    const post = normalizeDocToPost(snap.id, snap.data() as Record<string, unknown>);
    return post.status === 'published' ? post : null;
  } catch (err) {
    console.warn(`Could not load blog post "${clean}":`, err);
    return null;
  }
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
