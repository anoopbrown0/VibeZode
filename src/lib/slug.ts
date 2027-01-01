import type { ProjectCategory } from '../data/projects';

export const SITE_ORIGIN = 'https://vibezode.com';
export const SITE_NAME = 'VibeZode';
export const DEFAULT_HOME_TITLE = 'VibeZode – Play Free Browser Games & Discover AI Prompts';
export const DEFAULT_HOME_DESCRIPTION =
  'Discover free browser games, AI-built apps and creative prompts on VibeZode. Play instantly, explore new projects and build your own with AI.';

/**
 * Convert any title or label into a clean, lowercase, SEO-friendly URL slug.
 */
export function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length >= 1 && slug.length <= 120;
}

/**
 * Strip known catalog source prefixes so individual game/app URLs stay clean and readable.
 * e.g. "opg-swingverse" -> "swingverse", "ps-kestrel-nights-..." -> "kestrel-nights-..."
 */
export function getProjectSlug(project: { id: string; title: string }): string {
  const fromTitle = slugify(project.title);
  if (fromTitle) return fromTitle;
  const stripped = project.id.replace(/^(opg|ps|vg|vm|ind|mrv|st3d|sub)-/i, '');
  return slugify(stripped) || slugify(project.id) || 'project';
}

export function getProjectPath(project: {
  id: string;
  title: string;
  category: ProjectCategory;
}): string {
  const slug = getProjectSlug(project);
  if (project.category === 'Game') return `/games/${slug}`;
  return `/apps/${slug}`;
}

export function getPromptPath(project: { id: string; title: string }): string {
  return `/prompts/${getProjectSlug(project)}`;
}

export function getCategoryPath(genre: string): string {
  return `/category/${slugify(genre)}`;
}

export function getBlogPostPath(slug: string): string {
  return `/blog/${slugify(slug)}`;
}

export function toAbsoluteUrl(pathname: string): string {
  if (/^https?:\/\//i.test(pathname)) return pathname;
  const normalized = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${SITE_ORIGIN}${normalized}`;
}

export function isSafeHref(raw: string | undefined | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (trimmed.startsWith('#')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface ParsedRoute {
  kind: 'home' | 'showcase' | 'leaderboard' | 'blog' | 'blogPost' | 'extractor' | 'game' | 'app' | 'prompt' | 'category';
  slug?: string;
}

export function parseAppRoute(pathname: string): ParsedRoute {
  const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  if (clean === '/') return { kind: 'home' };
  if (clean === '/showcase') return { kind: 'showcase' };
  if (clean === '/leaderboard') return { kind: 'leaderboard' };
  if (clean === '/blog') return { kind: 'blog' };
  if (clean === '/extractor') return { kind: 'extractor' };

  const blogMatch = clean.match(/^\/blog\/([^/]+)$/i);
  if (blogMatch) return { kind: 'blogPost', slug: decodeURIComponent(blogMatch[1]).toLowerCase() };

  const gameMatch = clean.match(/^\/games?\/([^/]+)$/i);
  if (gameMatch) return { kind: 'game', slug: decodeURIComponent(gameMatch[1]).toLowerCase() };

  const appMatch = clean.match(/^\/apps?\/([^/]+)$/i);
  if (appMatch) return { kind: 'app', slug: decodeURIComponent(appMatch[1]).toLowerCase() };

  const promptMatch = clean.match(/^\/prompts?\/([^/]+)$/i);
  if (promptMatch) return { kind: 'prompt', slug: decodeURIComponent(promptMatch[1]).toLowerCase() };

  const catMatch = clean.match(/^\/categor(?:y|ies)\/([^/]+)$/i);
  if (catMatch) return { kind: 'category', slug: decodeURIComponent(catMatch[1]).toLowerCase() };

  return { kind: 'home' };
}
