import 'dotenv/config';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const OWNER_EMAIL = 'anoopbrown0@gmail.com';
const MAX_FETCH_BYTES = 2_500_000;
const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 3;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 25;

type ProjectCategory = 'Game' | 'App' | 'Dashboard';
type PromptSource = 'creator' | 'ai-enhanced' | 'ai-generated';

interface ExtractedCatalogItem {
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

interface AuthedRequest extends Request {
  ownerUid?: string;
  ownerEmail?: string;
}

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

interface HtmlCandidate {
  title: string;
  websiteUrl: string;
  imageUrl?: string;
  snippet: string;
  playsHint?: number;
}

const firebaseConfig: FirebaseAppletConfig = (() => {
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
})();

const aiClient = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const rateBuckets = new Map<string, number[]>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

// Verify Firebase ID token via Google Identity Toolkit REST lookup (no IAM required)
async function requireVerifiedOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Sign in with the verified owner account to use link import.' });
      return;
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    if (!firebaseConfig.apiKey) {
      res.status(500).json({ error: 'Server authentication configuration is missing.' });
      return;
    }

    const lookupUrl = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const lookupRes = await fetch(lookupUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
      signal: AbortSignal.timeout(7000),
    });

    if (!lookupRes.ok) {
      res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
      return;
    }

    const lookupData = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupData.users?.[0];
    const email = user?.email?.trim().toLowerCase() ?? '';
    if (!user?.localId || !user.emailVerified || email !== OWNER_EMAIL) {
      res.status(403).json({ error: 'Owner permissions required for link import.' });
      return;
    }

    if (!checkRateLimit(user.localId)) {
      res.status(429).json({ error: 'Too many import requests. Please wait a few minutes and try again.' });
      return;
    }

    req.ownerUid = user.localId;
    req.ownerEmail = email;
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify owner session. Please try again.' });
  }
}

function isPrivateIpAddress(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  const mappedV4 = clean.startsWith('::ffff:') ? clean.slice(7) : null;
  if (mappedV4 && net.isIPv4(mappedV4)) {
    return isPrivateIpAddress(mappedV4);
  }
  if (net.isIPv4(clean)) {
    const parts = clean.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(clean)) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true;
    if (clean.startsWith('fe8') || clean.startsWith('fe9') || clean.startsWith('fea') || clean.startsWith('feb')) {
      return true;
    }
    if (clean.startsWith('ff')) return true;
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) {
    throw new Error('Please enter a valid http:// or https:// URL.');
  }
  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Invalid URL format.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// links are allowed.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    throw new Error('Local or internal addresses cannot be crawled.');
  }

  if (net.isIP(host)) {
    if (isPrivateIpAddress(host)) {
      throw new Error('Private or reserved IP addresses cannot be crawled.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve hostname for this URL.');
  }
  for (const rec of records) {
    if (isPrivateIpAddress(rec.address)) {
      throw new Error('Resolved address points to a private or reserved network.');
    }
  }
  return parsed;
}

async function readLimitedText(res: globalThis.Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        const remaining = maxBytes - (total - value.byteLength);
        if (remaining > 0) chunks.push(value.slice(0, remaining));
        break;
      }
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  const combined = new Uint8Array(chunks.reduce((sum, c) => sum + c.byteLength, 0));
  let offset = 0;
  for (const c of chunks) {
    combined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(combined);
}

async function safeFetchHtml(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VibezodeBot/1.0; +https://vibezode.app)',
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.1',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc || hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects while fetching this URL.');
      }
      const nextRaw = new URL(loc, currentUrl).toString();
      currentUrl = (await assertSafePublicUrl(nextRaw)).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Target website returned HTTP ${res.status}.`);
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
    if (
      contentType &&
      !contentType.includes('text/html') &&
      !contentType.includes('application/xhtml') &&
      !contentType.includes('text/plain') &&
      !contentType.includes('application/json')
    ) {
      throw new Error('URL did not return a readable webpage.');
    }

    const html = await readLimitedText(res, MAX_FETCH_BYTES);
    return { html, finalUrl: currentUrl };
  }
  throw new Error('Unable to fetch target URL.');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_m, code) => {
      const n = Number(code);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveSafeHttpUrl(raw: string | undefined, baseUrl: string, maxLen = 500): string | undefined {
  if (!raw) return undefined;
  const trimmed = decodeHtmlEntities(raw).trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return undefined;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return undefined;
    const str = resolved.toString();
    return str.length >= 8 && str.length <= maxLen ? str : undefined;
  } catch {
    return undefined;
  }
}

function extractMeta(html: string, attrName: string, attrValue: string): string | undefined {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reA = new RegExp(
    `<meta[^>]*${attrName}\\s*=\\s*["']${escaped}["'][^>]*content\\s*=\\s*["']([^"']+)["'][^>]*>`,
    'i'
  );
  const reB = new RegExp(
    `<meta[^>]*content\\s*=\\s*["']([^"']+)["'][^>]*${attrName}\\s*=\\s*["']${escaped}["'][^>]*>`,
    'i'
  );
  const hit = html.match(reA)?.[1] ?? html.match(reB)?.[1];
  return hit ? decodeHtmlEntities(hit).trim() : undefined;
}

function extractSinglePageSignals(html: string, finalUrl: string) {
  const rawTitleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const ogTitle = extractMeta(html, 'property', 'og:title');
  const twitterTitle = extractMeta(html, 'name', 'twitter:title');
  const ogDesc = extractMeta(html, 'property', 'og:description');
  const metaDesc = extractMeta(html, 'name', 'description');
  const twitterDesc = extractMeta(html, 'name', 'twitter:description');
  const ogSiteName = extractMeta(html, 'property', 'og:site_name');
  const authorMeta = extractMeta(html, 'name', 'author');
  const ogImage =
    extractMeta(html, 'property', 'og:image:secure_url') ??
    extractMeta(html, 'property', 'og:image') ??
    extractMeta(html, 'name', 'twitter:image:src') ??
    extractMeta(html, 'name', 'twitter:image');

  const jsonLdSnippets: string[] = [];
  const jsonLdRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = jsonLdRe.exec(html)) && jsonLdSnippets.length < 3) {
    const clean = ldMatch[1].trim().slice(0, 1500);
    if (clean) jsonLdSnippets.push(clean);
  }

  let bodyText = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  bodyText = stripTags(bodyText).slice(0, 3500);

  let host = '';
  try {
    host = new URL(finalUrl).hostname.replace(/^www\./i, '');
  } catch {
    host = 'web';
  }

  const resolvedImg = resolveSafeHttpUrl(ogImage, finalUrl, 500);
  const title = stripTags(ogTitle || twitterTitle || rawTitleTag || host).slice(0, 100);
  const description = stripTags(ogDesc || twitterDesc || metaDesc || '').slice(0, 500);

  return {
    finalUrl,
    host,
    title,
    description,
    imageUrl: resolvedImg,
    authorHint: stripTags(authorMeta || ogSiteName || host).slice(0, 60),
    jsonLdSnippets,
    bodyText,
  };
}

function classifyHeuristic(text: string, url: string): { category: ProjectCategory; genre: string } {
  const hay = `${text} ${url}`.toLowerCase();
  const isDashboard =
    /\b(dashboard|analytics|telemetry|metrics|tracker|kpi|monitoring|admin panel|bi tool|reporting|crm|finance tracker)\b/.test(
      hay
    );
  if (isDashboard) {
    return { category: 'Dashboard', genre: 'Analytics' };
  }
  const isGame =
    /\b(game|play|arcade|puzzle|shooter|rpg|racing|drift|platformer|sandbox|multiplayer|duel|spell|boss|score|leaderboard|level|itch\.io|patch\.gg|bumshi|chess|wordle|roguelike|battle|simulator|sim)\b/.test(
      hay
    );
  if (isGame) {
    if (/\b(race|racing|drive|driving|car|drift)\b/.test(hay)) return { category: 'Game', genre: 'Racing' };
    if (/\b(puzzle|match|word|chess|sudoku|logic)\b/.test(hay)) return { category: 'Game', genre: 'Puzzle' };
    if (/\b(shoot|shooter|fps|battle|duel|combat|action|boss|sword|magic)\b/.test(hay)) {
      return { category: 'Game', genre: 'Action' };
    }
    if (/\b(sandbox|build|craft|world|sim|simulation)\b/.test(hay)) return { category: 'Game', genre: 'Sandbox' };
    return { category: 'Game', genre: 'Arcade' };
  }
  if (/\b(ai|prompt|llm|generator|copilot|agent)\b/.test(hay)) return { category: 'App', genre: 'AI Tool' };
  if (/\b(design|canvas|draw|editor|photo|video|music|audio)\b/.test(hay)) {
    return { category: 'App', genre: 'Creative' };
  }
  return { category: 'App', genre: 'Productivity' };
}

function ensureWordRangePrompt(rawPrompt: string, fallbackContext: { title: string; summary: string; category: ProjectCategory; host: string }): string {
  let clean = rawPrompt.replace(/\s+/g, ' ').trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean) : [];
  if (words.length >= 52 && clean.length <= 3000) {
    return clean.slice(0, 3000);
  }
  const addition =
    fallbackContext.category === 'Game'
      ? `Design ${fallbackContext.title} as an instant browser-based ${fallbackContext.category.toLowerCase()} inspired by ${fallbackContext.host}. ${fallbackContext.summary} Include responsive controls for both desktop and mobile screens, crisp visual feedback on every player action, a clean HUD tracking progress and score, smooth 60fps rendering, cohesive lighting and typography, quick restart flow, and an engaging core loop with escalating challenge and satisfying polish.`
      : fallbackContext.category === 'Dashboard'
        ? `Build ${fallbackContext.title} as a polished web dashboard inspired by ${fallbackContext.host}. ${fallbackContext.summary} Organize key metrics into clean KPI cards, interactive filters, responsive charts, and scannable data tables with crisp spacing, balanced contrast, light/dark adaptability, keyboard-friendly navigation, empty and loading states, and snappy real-time visual feedback across desktop and mobile viewports.`
        : `Build ${fallbackContext.title} as a sleek, focused web application inspired by ${fallbackContext.host}. ${fallbackContext.summary} Craft an intuitive single-screen interface with responsive desktop and mobile layouts, clear visual hierarchy, fast interactive workflows, helpful inline feedback, keyboard shortcuts where useful, smooth micro-interactions, accessible contrast, and clean modular architecture ready for instant browser use without installation.`;
  clean = clean ? `${clean} ${addition}` : addition;
  return clean.slice(0, 3000);
}

function clampSummary(raw: string, fallbackTitle: string, host: string): string {
  const clean = raw.replace(/\s+/g, ' ').trim();
  if (clean.length >= 10 && clean.length <= 240) return clean;
  if (clean.length > 240) return `${clean.slice(0, 237).trim()}...`;
  return `Interactive build hosted at ${host}: ${fallbackTitle}.`.slice(0, 240);
}

function normalizeCategory(raw: string | undefined, fallback: ProjectCategory): ProjectCategory {
  const v = (raw ?? '').trim().toLowerCase();
  if (v === 'game') return 'Game';
  if (v === 'dashboard') return 'Dashboard';
  if (v === 'app') return 'App';
  return fallback;
}

function parsePlaysCount(text: string): number | undefined {
  const match = text.match(/(\d+(?:\.\d+)?)\s*([kKmMbB])?\s*(?:plays?|views?|runs?)\b/i);
  if (!match) return undefined;
  const num = parseFloat(match[1]);
  if (!Number.isFinite(num)) return undefined;
  const suffix = (match[2] ?? '').toLowerCase();
  if (suffix === 'k') return Math.round(num * 1_000);
  if (suffix === 'm') return Math.round(num * 1_000_000);
  if (suffix === 'b') return Math.round(num * 1_000_000_000);
  return Math.round(num);
}

const SKIP_PATH_RE =
  /\/(login|signin|sign-in|signup|sign-up|register|pricing|terms|privacy|about|contact|faq|docs|blog|changelog|status|help|legal|support|cookie|settings|profile|account)\b/i;

function extractSiteCandidates(html: string, finalUrl: string): HtmlCandidate[] {
  const candidates: HtmlCandidate[] = [];
  const seen = new Set<string>();
  const baseHost = new URL(finalUrl).hostname.replace(/^www\./i, '');

  const addCandidate = (cand: HtmlCandidate) => {
    const cleanUrl = cand.websiteUrl.split('#')[0];
    if (seen.has(cleanUrl)) return;
    if (SKIP_PATH_RE.test(cleanUrl)) return;
    if (cand.title.length < 2 || cand.title.length > 90) return;
    if (/^(home|menu|login|sign in|sign up|submit|pricing|about|more|view all|explore|play|open|learn more)$/i.test(cand.title)) {
      return;
    }
    seen.add(cleanUrl);
    candidates.push({
      ...cand,
      title: cand.title.slice(0, 80),
      websiteUrl: cleanUrl.slice(0, 300),
      snippet: cand.snippet.replace(/\s+/g, ' ').trim().slice(0, 260),
    });
  };

  // 1. Anchor cards (great for standard HTML galleries, itch.io, directories, etc.)
  const anchorRe = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{1,2200}?)<\/a>/gi;
  let match: RegExpExecArray | null;
  while ((match = anchorRe.exec(html)) && candidates.length < 90) {
    const rawHref = match[1];
    const inner = match[2];
    const resolvedUrl = resolveSafeHttpUrl(rawHref, finalUrl, 300);
    if (!resolvedUrl) continue;
    if (resolvedUrl === finalUrl || resolvedUrl === `${finalUrl}/`) continue;

    // Skip pure external social links unless they look like hosted builds
    let linkHost = '';
    try {
      linkHost = new URL(resolvedUrl).hostname.replace(/^www\./i, '');
    } catch {
      continue;
    }
    if (/(twitter\.com|x\.com|discord\.(gg|com)|github\.com|youtube\.com|youtu\.be|instagram\.com|tiktok\.com|linkedin\.com|reddit\.com|mailto:)/i.test(linkHost)) {
      continue;
    }

    const imgMatch =
      inner.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>/i)?.[1] ??
      inner.match(/<img[^>]+srcset=["']([^\s,"']+)/i)?.[1];
    const imgAlt = inner.match(/<img[^>]+alt=["']([^"']+)["']/i)?.[1];
    const heading = inner.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1];
    const innerText = stripTags(inner);
    const titleRaw = stripTags(heading || imgAlt || innerText.split('·')[0] || '');
    if (!titleRaw || titleRaw.length < 2) continue;

    const looksLikeProjectPath =
      /\/(play|game|games|app|apps|project|projects|showcase|build|builds|demo|demos|tool|tools|dashboard|level|p|item|view)\//i.test(
        resolvedUrl
      ) || Boolean(imgMatch);

    if (!looksLikeProjectPath && linkHost === baseHost) continue;

    const imageUrl = resolveSafeHttpUrl(imgMatch, finalUrl, 500);
    const playsHint = parsePlaysCount(innerText);

    addCandidate({
      title: titleRaw,
      websiteUrl: resolvedUrl,
      imageUrl,
      snippet: innerText,
      playsHint,
    });
  }

  // 2. Embedded JSON/RSC blocks (captures Next.js / SPA sites like patch.gg, promptshipped, etc.)
  const unescaped = html.replace(/\\"/g, '"');
  const slugImgRe =
    /"title"\s*:\s*"([^"]{2,75})"[\s\S]{0,600}?"(?:description|summary|tagline)"\s*:\s*"([^"]{8,260})"/g;
  let jm: RegExpExecArray | null;
  let jsonFound = 0;
  while ((jm = slugImgRe.exec(unescaped)) && jsonFound < 40) {
    const start = Math.max(0, jm.index - 220);
    const end = Math.min(unescaped.length, jm.index + jm[0].length + 450);
    const windowStr = unescaped.slice(start, end);
    const rawUrl =
      windowStr.match(/"(?:url|href|websiteUrl|playUrl|play_url|demoUrl|link)"\s*:\s*"(https?:\/\/[^"]{8,280})"/i)?.[1] ??
      windowStr.match(/"(?:slug|path)"\s*:\s*"(\/?[a-zA-Z0-9_/-]{2,120})"/i)?.[1];
    const rawImg = windowStr.match(
      /"(?:image|imageUrl|cover|coverUrl|thumbnail|thumbnailUrl|ogImage|banner|media_url)"\s*:\s*"(https?:\/\/[^"]{8,480})"/i
    )?.[1];
    const playsNumMatch = windowStr.match(/"(?:plays|play_count|views|likes)"\s*:\s*(\d+)/i)?.[1];

    const resolvedUrl = resolveSafeHttpUrl(rawUrl, finalUrl, 300);
    if (!resolvedUrl) continue;
    jsonFound++;
    addCandidate({
      title: decodeHtmlEntities(jm[1]).trim(),
      websiteUrl: resolvedUrl,
      imageUrl: resolveSafeHttpUrl(rawImg, finalUrl, 500),
      snippet: decodeHtmlEntities(jm[2]).trim(),
      playsHint: playsNumMatch ? Number(playsNumMatch) : undefined,
    });
  }

  // Sort by popularity hint, then presence of thumbnail image, then description richness
  candidates.sort((a, b) => {
    const pDiff = (b.playsHint ?? 0) - (a.playsHint ?? 0);
    if (pDiff !== 0) return pDiff;
    const iDiff = Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl));
    if (iDiff !== 0) return iDiff;
    return b.snippet.length - a.snippet.length;
  });

  return candidates.slice(0, 32);
}

function safeParseJson<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
    if (!fenced) return null;
    try {
      return JSON.parse(fenced.trim()) as T;
    } catch {
      return null;
    }
  }
}

async function enrichSingleWithGemini(signals: ReturnType<typeof extractSinglePageSignals>): Promise<{
  item: ExtractedCatalogItem;
  warning?: string;
}> {
  const heuristic = classifyHeuristic(`${signals.title} ${signals.description} ${signals.bodyText.slice(0, 800)}`, signals.finalUrl);
  const fallbackItem: ExtractedCatalogItem = {
    title: (signals.title || signals.host).slice(0, 80),
    category: heuristic.category,
    genre: heuristic.genre,
    summary: clampSummary(signals.description, signals.title, signals.host),
    prompt: ensureWordRangePrompt('', {
      title: signals.title || signals.host,
      summary: signals.description || `Explore ${signals.title} directly in the browser.`,
      category: heuristic.category,
      host: signals.host,
    }),
    authorName: (signals.authorHint || signals.host).slice(0, 60),
    websiteUrl: signals.finalUrl.slice(0, 300),
    ...(signals.imageUrl ? { imageUrl: signals.imageUrl } : {}),
    promptSource: 'ai-generated',
  };

  if (!aiClient) {
    return {
      item: fallbackItem,
      warning: 'Metadata extracted from page. AI enrichment is unavailable without GEMINI_API_KEY configured.',
    };
  }

  try {
    const promptInput = JSON.stringify({
      url: signals.finalUrl,
      host: signals.host,
      title: signals.title,
      description: signals.description,
      authorHint: signals.authorHint,
      jsonLd: signals.jsonLdSnippets,
      bodyExcerpt: signals.bodyText.slice(0, 3000),
    });

    const interaction = await aiClient.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You curate a showcase library called Vibezode for single-prompt web games, apps, and dashboards. ' +
        'Analyze the crawled webpage JSON and extract clean, accurate metadata. ' +
        'Classify category strictly as "Game", "App", or "Dashboard". ' +
        'Write a punchy summary between 60 and 180 characters. ' +
        'For "prompt", if the webpage explicitly contains the original creator prompt, reuse it and set promptSource="creator". ' +
        'Otherwise write a vivid, faithful single build prompt of 65 to 110 words that would recreate this exact product (core mechanics/features, visual aesthetic, layout, controls, and feel) and set promptSource="ai-generated". ' +
        'Never invent fake play counts or external links.',
      input: promptInput,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            category: { type: 'string', enum: ['Game', 'App', 'Dashboard'] },
            genre: { type: 'string' },
            summary: { type: 'string' },
            prompt: { type: 'string' },
            authorName: { type: 'string' },
            promptSource: { type: 'string', enum: ['creator', 'ai-generated'] },
          },
          required: ['title', 'category', 'genre', 'summary', 'prompt', 'authorName', 'promptSource'],
        },
      },
    });

    const parsed = safeParseJson<Partial<ExtractedCatalogItem>>(interaction.output_text);
    if (!parsed) {
      return { item: fallbackItem, warning: 'Used direct page metadata because structured AI output could not be parsed.' };
    }

    const category = normalizeCategory(parsed.category, heuristic.category);
    const title = (parsed.title || fallbackItem.title).trim().slice(0, 80);
    const summary = clampSummary(parsed.summary || fallbackItem.summary, title, signals.host);
    const prompt = ensureWordRangePrompt(parsed.prompt || '', {
      title,
      summary,
      category,
      host: signals.host,
    });

    return {
      item: {
        title: title.length >= 2 ? title : fallbackItem.title,
        category,
        genre: (parsed.genre || heuristic.genre).trim().slice(0, 40),
        summary,
        prompt,
        authorName: (parsed.authorName || fallbackItem.authorName).trim().slice(0, 60) || signals.host,
        websiteUrl: signals.finalUrl.slice(0, 300),
        ...(signals.imageUrl ? { imageUrl: signals.imageUrl } : {}),
        promptSource: parsed.promptSource === 'creator' ? 'creator' : 'ai-generated',
      },
    };
  } catch (err) {
    console.error('Gemini single URL extraction failed:', err instanceof Error ? err.message : err);
    return {
      item: fallbackItem,
      warning: 'Extracted page metadata directly because AI enrichment encountered an error.',
    };
  }
}

async function enrichCrawlWithGemini(
  candidates: HtmlCandidate[],
  sourceUrl: string
): Promise<{ items: ExtractedCatalogItem[]; warning?: string }> {
  const sourceHost = new URL(sourceUrl).hostname.replace(/^www\./i, '');

  const buildFallbackItems = (): ExtractedCatalogItem[] =>
    candidates.slice(0, 12).map((c) => {
      const heuristic = classifyHeuristic(`${c.title} ${c.snippet}`, c.websiteUrl);
      const summary = clampSummary(c.snippet, c.title, sourceHost);
      return {
        title: c.title.slice(0, 80),
        category: heuristic.category,
        genre: heuristic.genre,
        summary,
        prompt: ensureWordRangePrompt('', {
          title: c.title,
          summary,
          category: heuristic.category,
          host: sourceHost,
        }),
        authorName: sourceHost.slice(0, 60),
        websiteUrl: c.websiteUrl.slice(0, 300),
        ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}),
        promptSource: 'ai-generated',
        ...(c.playsHint ? { playsHint: c.playsHint } : {}),
      };
    });

  if (!aiClient || candidates.length === 0) {
    return {
      items: buildFallbackItems(),
      warning: !aiClient ? 'Crawled links using page metadata. Configure GEMINI_API_KEY for AI descriptions and prompts.' : undefined,
    };
  }

  try {
    const compact = candidates.slice(0, 28).map((c, idx) => ({
      idx,
      title: c.title,
      url: c.websiteUrl,
      hasImage: Boolean(c.imageUrl),
      playsHint: c.playsHint ?? null,
      snippet: c.snippet.slice(0, 180),
    }));

    const interaction = await aiClient.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You curate a showcase library called Vibezode. Given candidate links crawled from a website, ' +
        'select up to 12 of the best, most popular actual games, apps, or dashboards (skip navigation pages, categories, marketing pages, or duplicates). ' +
        'Return each item referencing its exact "idx" from the input list so URLs and cover images stay authentic. ' +
        'Classify each strictly as "Game", "App", or "Dashboard", assign a concise genre, write a crisp 50-160 character summary, ' +
        'and write a 60-90 word faithful build prompt describing its features, visuals, and interaction.',
      input: JSON.stringify({ sourceUrl, candidates: compact }),
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  idx: { type: 'integer' },
                  title: { type: 'string' },
                  category: { type: 'string', enum: ['Game', 'App', 'Dashboard'] },
                  genre: { type: 'string' },
                  summary: { type: 'string' },
                  prompt: { type: 'string' },
                  authorName: { type: 'string' },
                },
                required: ['idx', 'title', 'category', 'genre', 'summary', 'prompt'],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const parsed = safeParseJson<{
      items?: Array<{
        idx: number;
        title?: string;
        category?: string;
        genre?: string;
        summary?: string;
        prompt?: string;
        authorName?: string;
      }>;
    }>(interaction.output_text);

    if (!parsed?.items || parsed.items.length === 0) {
      return {
        items: buildFallbackItems(),
        warning: 'Used direct crawled metadata because AI selection returned no items.',
      };
    }

    const usedUrls = new Set<string>();
    const results: ExtractedCatalogItem[] = [];
    for (const row of parsed.items) {
      if (results.length >= 12) break;
      const orig = candidates[row.idx];
      if (!orig || usedUrls.has(orig.websiteUrl)) continue;
      usedUrls.add(orig.websiteUrl);

      const heuristic = classifyHeuristic(`${orig.title} ${orig.snippet}`, orig.websiteUrl);
      const category = normalizeCategory(row.category, heuristic.category);
      const title = (row.title || orig.title).trim().slice(0, 80);
      const summary = clampSummary(row.summary || orig.snippet, title, sourceHost);
      const prompt = ensureWordRangePrompt(row.prompt || '', {
        title,
        summary,
        category,
        host: sourceHost,
      });

      results.push({
        title: title.length >= 2 ? title : orig.title,
        category,
        genre: (row.genre || heuristic.genre).trim().slice(0, 40),
        summary,
        prompt,
        authorName: (row.authorName || sourceHost).trim().slice(0, 60) || sourceHost,
        websiteUrl: orig.websiteUrl.slice(0, 300),
        ...(orig.imageUrl ? { imageUrl: orig.imageUrl } : {}),
        promptSource: 'ai-generated',
        ...(orig.playsHint ? { playsHint: orig.playsHint } : {}),
      });
    }

    return { items: results.length > 0 ? results : buildFallbackItems() };
  } catch (err) {
    console.error('Gemini site crawl enrichment failed:', err instanceof Error ? err.message : err);
    return {
      items: buildFallbackItems(),
      warning: 'Crawled links using page metadata because AI enrichment encountered an error.',
    };
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });
  app.use(express.json({ limit: '32kb' }));

  app.post('/api/admin/extract-url', requireVerifiedOwner, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Please provide a game, app, or dashboard URL.' });
        return;
      }
      const { html, finalUrl } = await safeFetchHtml(rawUrl);
      const signals = extractSinglePageSignals(html, finalUrl);
      const { item, warning } = await enrichSingleWithGemini(signals);
      res.json({ item, ...(warning ? { warning } : {}) });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not extract details from that link.',
      });
    }
  });

  app.post('/api/admin/crawl-site', requireVerifiedOwner, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Please provide a website URL to crawl.' });
        return;
      }
      const { html, finalUrl } = await safeFetchHtml(rawUrl);
      const candidates = extractSiteCandidates(html, finalUrl);

      if (candidates.length === 0) {
        // Fallback: treat the URL itself as a single page extraction so the user still gets value
        const signals = extractSinglePageSignals(html, finalUrl);
        const { item, warning } = await enrichSingleWithGemini(signals);
        res.json({
          sourceUrl: finalUrl,
          discoveredCount: 1,
          items: [item],
          warning:
            warning ??
            'No multi-item directory cards were found on this page, so the page itself was extracted instead.',
        });
        return;
      }

      const { items, warning } = await enrichCrawlWithGemini(candidates, finalUrl);
      res.json({
        sourceUrl: finalUrl,
        discoveredCount: candidates.length,
        items,
        ...(warning ? { warning } : {}),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not crawl that website.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vibezode server listening on http://localhost:${PORT}`);
  });
}

void startServer();
