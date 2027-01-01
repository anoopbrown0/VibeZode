import 'dotenv/config';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import zlib from 'node:zlib';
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
async function verifyFirebaseIdToken(
  req: Request,
  res: Response,
  unauthorizedMessage: string
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: unauthorizedMessage });
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return null;
  }
  if (!firebaseConfig.apiKey) {
    res.status(500).json({ error: 'Server authentication configuration is missing.' });
    return null;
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
    return null;
  }

  const lookupData = (await lookupRes.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const user = lookupData.users?.[0];
  const email = user?.email?.trim().toLowerCase() ?? '';
  if (!user?.localId) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return null;
  }

  return {
    uid: user.localId,
    email,
    emailVerified: Boolean(user.emailVerified),
  };
}

async function requireVerifiedUser(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const verified = await verifyFirebaseIdToken(
      req,
      res,
      'Please sign in with Google to extract details from a link.'
    );
    if (!verified) return;
    if (!verified.emailVerified) {
      res.status(403).json({ error: 'A verified email account is required to extract links.' });
      return;
    }
    if (!checkRateLimit(`extract:${verified.uid}`)) {
      res.status(429).json({ error: 'Too many extract requests. Please wait a few minutes and try again.' });
      return;
    }
    req.ownerUid = verified.uid;
    req.ownerEmail = verified.email;
    next();
  } catch {
    res.status(401).json({ error: 'Could not verify your session. Please try again.' });
  }
}

async function requireVerifiedOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const verified = await verifyFirebaseIdToken(
      req,
      res,
      'Sign in with the verified owner account to use link import.'
    );
    if (!verified) return;
    if (!verified.emailVerified || verified.email !== OWNER_EMAIL) {
      res.status(403).json({ error: 'Owner permissions required for link import.' });
      return;
    }
    if (!checkRateLimit(verified.uid)) {
      res.status(429).json({ error: 'Too many import requests. Please wait a few minutes and try again.' });
      return;
    }
    req.ownerUid = verified.uid;
    req.ownerEmail = verified.email;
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

async function safeFetchHtmlWithHeaders(
  rawUrl: string,
  headers: Record<string, string>,
  maxBytes = MAX_FETCH_BYTES,
  timeoutMs = FETCH_TIMEOUT_MS
): Promise<{ html: string; finalUrl: string }> {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (res.status >= 300 && res.status < 400) {
      await res.body?.cancel().catch(() => {});
      const loc = res.headers.get('location');
      if (!loc || hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects while fetching this URL.');
      }
      const nextRaw = new URL(loc, currentUrl).toString();
      currentUrl = (await assertSafePublicUrl(nextRaw)).toString();
      continue;
    }

    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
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
      await res.body?.cancel().catch(() => {});
      throw new Error('URL did not return a readable webpage.');
    }

    const html = await readLimitedText(res, maxBytes);
    return { html, finalUrl: currentUrl };
  }
  throw new Error('Unable to fetch target URL.');
}

async function safeFetchHtml(rawUrl: string): Promise<{ html: string; finalUrl: string }> {
  return safeFetchHtmlWithHeaders(rawUrl, {
    'User-Agent': 'Mozilla/5.0 (compatible; VibezodeBot/1.0; +https://vibezode.app)',
    Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.1',
    'Accept-Language': 'en-US,en;q=0.9',
  });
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
  bodyText = stripTags(bodyText).slice(0, 6500);

  let host = '';
  try {
    host = new URL(finalUrl).hostname.replace(/^www\./i, '');
  } catch {
    host = 'web';
  }

  let jsonLdImage: string | undefined;
  for (const snippet of jsonLdSnippets) {
    const imgMatch = snippet.match(/"image"\s*:\s*"(https?:\/\/[^"]+)"/i);
    if (imgMatch?.[1]) {
      jsonLdImage = imgMatch[1];
      break;
    }
  }

  const resolvedImg = resolveSafeHttpUrl(ogImage ?? jsonLdImage, finalUrl, 500);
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

async function captureScreenshotUrl(targetUrl: string): Promise<string | undefined> {
  try {
    const safeTarget = (await assertSafePublicUrl(targetUrl)).toString();
    const endpoint = `https://api.microlink.io/?url=${encodeURIComponent(safeTarget)}&screenshot=true&meta=false`;
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VibezodeBot/1.0; +https://vibezode.app)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return undefined;
    const payload = (await res.json()) as {
      status?: string;
      data?: { screenshot?: { url?: string } };
    };
    const shotUrl = payload?.data?.screenshot?.url;
    if (typeof shotUrl !== 'string') return undefined;
    const resolved = resolveSafeHttpUrl(shotUrl, safeTarget, 500);
    if (!resolved || !resolved.startsWith('https://')) return undefined;
    return resolved;
  } catch {
    return undefined;
  }
}

const ALLOWED_PROXY_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const MAX_PROXY_IMAGE_BYTES = 3_500_000;

async function readLimitedBytes(res: globalThis.Response, maxBytes: number): Promise<Buffer> {
  if (!res.body) return Buffer.alloc(0);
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
        throw new Error('Image is too large to import (max 3.5 MB).');
      }
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c)));
}

async function safeFetchImageDataUrl(rawUrl: string): Promise<string> {
  let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; VibezodeBot/1.0; +https://vibezode.app)',
        Accept: 'image/webp,image/png,image/jpeg,image/gif,image/avif;q=0.9,*/*;q=0.1',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc || hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects while loading screenshot.');
      }
      currentUrl = (await assertSafePublicUrl(new URL(loc, currentUrl).toString())).toString();
      continue;
    }

    if (!res.ok) {
      throw new Error(`Screenshot host returned HTTP ${res.status}.`);
    }

    const rawMime = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
    if (!ALLOWED_PROXY_IMAGE_TYPES.has(rawMime)) {
      throw new Error('Link did not return a supported image format.');
    }
    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    const buffer = await readLimitedBytes(res, MAX_PROXY_IMAGE_BYTES);
    if (buffer.length < 32) {
      throw new Error('Fetched image was empty.');
    }
    return `data:${normalizedMime};base64,${buffer.toString('base64')}`;
  }
  throw new Error('Could not fetch screenshot image.');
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

function countWordsServer(text: string): number {
  const clean = text.trim();
  return clean ? clean.split(/\s+/).filter(Boolean).length : 0;
}

function trimToWordLimit(text: string, maxWords: number): string {
  const words = text.replace(/\s+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return words.join(' ');
  const sliced = words.slice(0, maxWords).join(' ');
  const lastPeriod = Math.max(sliced.lastIndexOf('. '), sliced.lastIndexOf('! '), sliced.lastIndexOf('? '));
  if (lastPeriod > Math.floor(sliced.length * 0.72)) {
    return sliced.slice(0, lastPeriod + 1).trim();
  }
  return `${sliced.replace(/[,;:\s]+$/, '')}.`;
}

function ensureWordRangePrompt(
  rawPrompt: string,
  fallbackContext: { title: string; summary: string; category: ProjectCategory; host: string },
  minWords = 52,
  maxWords = 500
): string {
  let clean = rawPrompt.replace(/\s+/g, ' ').trim();
  let wc = countWordsServer(clean);
  if (wc >= minWords && wc <= maxWords) {
    return clean;
  }
  if (wc > maxWords) {
    return trimToWordLimit(clean, maxWords);
  }

  const baseAddition =
    fallbackContext.category === 'Game'
      ? `Build ${fallbackContext.title} as an instant, zero-install browser game hosted on ${fallbackContext.host}. ${fallbackContext.summary} Anchor the core gameplay loop around immediate tactile action, escalating challenge, clear win/loss states, and instant one-click restarts. Design cohesive art direction with atmospheric lighting, crisp silhouettes, expressive motion, and readable high-contrast UI typography that pops cleanly in both desktop widescreen and mobile portrait frames. Implement responsive controls supporting keyboard/mouse input alongside intuitive on-screen touch steering or action triggers so mobile players have the same precision as desktop players. Add smooth 60fps rendering, responsive camera tracking, subtle screen shake, particle bursts, impact flashes, and satisfying micro-feedback for every jump, dash, collision, pickup, combo, or score milestone. Include a clean minimal HUD displaying only essential indicators such as score, progress, timer, health or streak, and a quick pause/restart menu without cluttering the playfield. Layer in procedural Web Audio sound effects with distinct pitch variation for actions, ambient background atmosphere, and a mute toggle saved across sessions.`
      : fallbackContext.category === 'Dashboard'
        ? `Build ${fallbackContext.title} as a polished, high-clarity web dashboard inspired by ${fallbackContext.host}. ${fallbackContext.summary} Organize primary metrics into clean KPI summary cards, interactive time-range and category filters, responsive multi-series charts with hover tooltips, and scannable sortable tables with generous whitespace and disciplined visual hierarchy. Ensure balanced light and dark theme contrast, keyboard-friendly navigation, crisp empty and loading skeleton states, CSV or snapshot export actions, and snappy real-time state updates across desktop, tablet, and mobile viewports. Use a clean modular architecture with strict typing, deterministic client-side state transitions, and accessible color semantics so insights are effortless to interpret at a glance.`
        : `Build ${fallbackContext.title} as a sleek, focused, zero-install web application inspired by ${fallbackContext.host}. ${fallbackContext.summary} Craft an intuitive interface with crisp visual hierarchy, generous spacing, clear primary actions, fast interactive workflows, helpful inline validation, keyboard shortcuts for power users, and smooth micro-interactions that feel immediate and responsive. Support both desktop and mobile viewports gracefully with adaptive navigation, accessible contrast in light and dark themes, clean empty and error states, and reliable client-side state persistence where useful. Keep the architecture modular, cleanly typed, and fast-loading so the app feels ready for everyday use right in the browser.`;

  clean = clean ? `${clean} ${baseAddition}` : baseAddition;

  if (minWords >= 400) {
    const extraDetail =
      fallbackContext.category === 'Game'
        ? ` Structure progression through varied levels, escalating difficulty curves, optional challenge objectives, or unlockable visual styles so players feel rewarded for mastering mechanics and returning for higher scores. Persist personal bests, settings, and unlocked cosmetics locally in browser storage with safe fallbacks. Tune physics and frame-rate-independent delta timing carefully so movement feels crisp on both 60Hz and high-refresh displays while keeping draw calls lean and memory usage stable. Include an inviting, atmospheric title screen that showcases the live scene immediately in the background with a prominent Play action, a compact controls reference, graphics or audio quality preferences, and zero blocking walls before gameplay begins.`
        : ` Refine transitions and micro-animations with subtle easing curves, respect reduced-motion preferences, maintain consistent spacing and border tokens across every panel and modal, and include clear status feedback for saving, filtering, or sharing workflows. Ensure fast initial paint, zero layout shift during data loading, clean responsive breakpoints from narrow phones up to wide desktop monitors, and polished touch targets throughout so every interaction feels intentional, dependable, and cohesive from first visit to repeat use.`;
    if (countWordsServer(clean) < minWords) {
      clean = `${clean} ${extraDetail}`;
    }
  }

  return trimToWordLimit(clean, maxWords);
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
    if (/(?:^|\.)(twitter\.com|x\.com|discord\.gg|discord\.com|discordapp\.com|github\.com|youtube\.com|youtu\.be|youtube-nocookie\.com|music\.youtube\.com|instagram\.com|instagr\.am|threads\.com|threads\.net|facebook\.com|fb\.com|fb\.watch|messenger\.com|meta\.com|meta\.ai|muse\.ai|whatsapp\.com|wa\.me|tiktok\.com|linkedin\.com|reddit\.com|pinterest\.com|snapchat\.com|spotify\.com|music\.apple\.com|soundcloud\.com|play\.google\.com|apps\.apple\.com|twitch\.tv|kick\.com|patreon\.com|ko-fi\.com|buymeacoffee\.com|linktr\.ee|beacons\.ai|stan\.store)$/i.test(linkHost) || /^mailto:/i.test(resolvedUrl)) {
      continue;
    }

    const imgMatch =
      inner.match(/<img[^>]+(?:src|data-src)=["']([^"']+)["'][^>]*>/i)?.[1] ??
      inner.match(/<img[^>]+srcset=["']([^\s,"']+)/i)?.[1];
    const imgAlt = inner.match(/<img[^>]+alt=["']([^"']+)["']/i)?.[1];
    const heading = inner.match(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/i)?.[1];
    const innerText = stripTags(inner);
    const titleRaw = stripTags(heading || imgAlt || innerText.split('·')[0] || '')
      .replace(/\s+(?:game\s+artwork|artwork|cover\s+art|cover\s+image|thumbnail|screenshot|banner|logo)$/i, '')
      .trim();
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

async function enrichSingleWithGemini(
  signals: ReturnType<typeof extractSinglePageSignals>,
  options?: { minWords?: number; maxWords?: number }
): Promise<{
  item: ExtractedCatalogItem;
  warning?: string;
}> {
  const minWords = options?.minWords ?? 400;
  const maxWords = options?.maxWords ?? 500;
  const heuristic = classifyHeuristic(`${signals.title} ${signals.description} ${signals.bodyText.slice(0, 1200)}`, signals.finalUrl);
  const fallbackItem: ExtractedCatalogItem = {
    title: (signals.title || signals.host).slice(0, 80),
    category: heuristic.category,
    genre: heuristic.genre,
    summary: clampSummary(signals.description, signals.title, signals.host),
    prompt: ensureWordRangePrompt(
      '',
      {
        title: signals.title || signals.host,
        summary: signals.description || `Explore ${signals.title} directly in the browser.`,
        category: heuristic.category,
        host: signals.host,
      },
      minWords,
      maxWords
    ),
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
      bodyExcerpt: signals.bodyText.slice(0, 6000),
    });

    const isLongPrompt = minWords >= 400;
    const promptInstruction = isLongPrompt
      ? `For "prompt", if the webpage explicitly contains a full original creator prompt of at least ${minWords} words, reuse it and set promptSource="creator". Otherwise write a rich, comprehensive, vivid, faithful single build prompt STRICTLY between ${minWords} and ${maxWords} words (aim for ~445 to 475 words) that would recreate this exact product from scratch in one shot. Include every real detail found in the page (title, premise, core loop, game modes or app workflows, controls on both desktop and mobile, visual art direction, lighting, palette, UI/HUD, audio/sound design, progression/scoring, settings, responsive layout, performance, and technical architecture). Write flowing prose paragraphs with zero markdown headings, zero bullet lists, and do not mention word counts. Set promptSource="ai-generated".`
      : 'For "prompt", if the webpage explicitly contains the original creator prompt, reuse it and set promptSource="creator". Otherwise write a vivid, faithful single build prompt of 65 to 110 words that would recreate this exact product (core mechanics/features, visual aesthetic, layout, controls, and feel) and set promptSource="ai-generated".';

    const interaction = await aiClient.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You curate a showcase library called Vibezode for single-prompt web games, apps, and dashboards. ' +
        'Analyze the crawled webpage JSON and extract clean, accurate metadata. ' +
        'Classify category strictly as "Game", "App", or "Dashboard". ' +
        'Write a punchy summary between 60 and 180 characters. ' +
        promptInstruction + ' ' +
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
    let candidatePrompt = (parsed.prompt || '').replace(/\s+/g, ' ').trim();

    // If Gemini returned slightly under the 400-word target, do one focused expansion pass so the prose stays 100% cohesive & specific.
    if (isLongPrompt && countWordsServer(candidatePrompt) >= 80 && countWordsServer(candidatePrompt) < minWords) {
      try {
        const expandRes = await aiClient.interactions.create({
          model: 'gemini-helium',
          system_instruction:
            `Expand and enrich the given build prompt into a single cohesive, vivid, ready-to-paste specification strictly between ${minWords} and ${maxWords} words (target 455 words). Keep every real fact accurate, write plain prose with no markdown headings or bullet points, and never mention word count.`,
          input: JSON.stringify({
            title,
            category,
            summary,
            url: signals.finalUrl,
            draftPrompt: candidatePrompt,
            bodyExcerpt: signals.bodyText.slice(0, 3500),
          }),
          generation_config: { thinking_level: 'low' },
          store: false,
        });
        const expanded = (expandRes.output_text ?? '').replace(/\s+/g, ' ').trim();
        if (countWordsServer(expanded) >= minWords - 20) {
          candidatePrompt = expanded;
        }
      } catch {
        // Fall through to deterministic padding in ensureWordRangePrompt
      }
    }

    const prompt = ensureWordRangePrompt(
      candidatePrompt,
      {
        title,
        summary,
        category,
        host: signals.host,
      },
      minWords,
      maxWords
    );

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

  app.post('/api/extract-url', requireVerifiedUser, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Please paste a game, app, or website link.' });
        return;
      }
      const { html, finalUrl } = await safeFetchHtml(rawUrl);
      const signals = extractSinglePageSignals(html, finalUrl);
      const screenshotPromise = signals.imageUrl
        ? Promise.resolve(signals.imageUrl)
        : captureScreenshotUrl(finalUrl);
      const [enrichResult, resolvedImageUrl] = await Promise.all([
        enrichSingleWithGemini(signals, { minWords: 400, maxWords: 500 }),
        screenshotPromise,
      ]);
      const finalItem: ExtractedCatalogItem = {
        ...enrichResult.item,
        ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      };
      res.json({ item: finalItem, ...(enrichResult.warning ? { warning: enrichResult.warning } : {}) });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not extract details from that link.',
      });
    }
  });

  app.post('/api/proxy-image', requireVerifiedUser, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Image URL is required.' });
        return;
      }
      const dataUrl = await safeFetchImageDataUrl(rawUrl);
      res.json({ dataUrl });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not load screenshot for adjustment.',
      });
    }
  });

  const normalizeUrlKey = (raw: string): string => {
    try {
      const u = new URL(raw);
      return `${u.hostname.replace(/^www\./i, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
    } catch {
      return raw.trim().toLowerCase().replace(/\/+$/, '');
    }
  };

  const SOFT_ERROR_RE =
    /\b(404\s*not\s*found|page\s*not\s*found|could\s*not\s*be\s*found|domain\s*(is\s*)?for\s*sale|this\s*domain\s*is\s*parked|access\s*denied|forbidden|error\s*403|error\s*404|error\s*500|site\s*unavailable|under\s*construction)\b/i;

  const inspectPlayableGameUrl = async (
    rawUrl: string
  ): Promise<{ playable: boolean; finalUrl: string; ogImage?: string }> => {
    try {
      let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const res = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.1',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          signal: AbortSignal.timeout(5500),
        });

        if (res.status >= 300 && res.status < 400) {
          await res.body?.cancel().catch(() => {});
          const loc = res.headers.get('location');
          if (!loc || hop === MAX_REDIRECTS) {
            return { playable: false, finalUrl: currentUrl };
          }
          const nextUrl = (await assertSafePublicUrl(new URL(loc, currentUrl).toString())).toString();
          if (SKIP_PATH_RE.test(nextUrl)) {
            return { playable: false, finalUrl: nextUrl };
          }
          currentUrl = nextUrl;
          continue;
        }

        if (res.status < 200 || res.status >= 300) {
          await res.body?.cancel().catch(() => {});
          return { playable: false, finalUrl: currentUrl };
        }

        const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
        if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
          await res.body?.cancel().catch(() => {});
          return { playable: false, finalUrl: currentUrl };
        }

        // Read up to 48 KB to verify it's a real playable HTML page and grab og:image if missing
        const sampleHtml = await readLimitedText(res, 48_000);
        if (sampleHtml.trim().length < 150) {
          return { playable: false, finalUrl: currentUrl };
        }

        const titleTag = stripTags(sampleHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
        const headText = stripTags(sampleHtml.slice(0, 8000));
        if (
          /^(404|403|500|502|503|error|not found|page not found|access denied|sign in|log in)$/i.test(
            titleTag.trim()
          ) ||
          SOFT_ERROR_RE.test(titleTag) ||
          (sampleHtml.length < 4000 && SOFT_ERROR_RE.test(headText))
        ) {
          return { playable: false, finalUrl: currentUrl };
        }

        const rawOg =
          extractMeta(sampleHtml, 'property', 'og:image:secure_url') ??
          extractMeta(sampleHtml, 'property', 'og:image') ??
          extractMeta(sampleHtml, 'name', 'twitter:image:src') ??
          extractMeta(sampleHtml, 'name', 'twitter:image');
        const ogImage = resolveSafeHttpUrl(rawOg, currentUrl, 500);

        return { playable: true, finalUrl: currentUrl, ogImage };
      }
      return { playable: false, finalUrl: currentUrl };
    } catch {
      return { playable: false, finalUrl: rawUrl };
    }
  };

  // --- Social link extraction helpers (YouTube & Instagram -> real playable web games) ---
  const BROWSER_UA =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
  const SOCIAL_PREVIEW_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)';

  const NON_GAME_HOST_RE =
    /(?:^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|ytimg\.com|music\.youtube\.com|tv\.youtube\.com|studio\.youtube\.com|kids\.youtube\.com|blog\.youtube|instagram\.com|instagr\.am|cdninstagram\.com|help\.instagram\.com|about\.instagram\.com|privacycenter\.instagram\.com|ig\.me|facebook\.com|fb\.com|fb\.me|fb\.watch|fbcdn\.net|about\.fb\.com|business\.facebook\.com|developers\.facebook\.com|messenger\.com|m\.me|threads\.net|threads\.com|l\.threads\.net|l\.threads\.com|l\.instagram\.com|l\.facebook\.com|lm\.facebook\.com|meta\.com|meta\.ai|about\.meta\.com|store\.meta\.com|horizon\.meta\.com|oculus\.com|quest\.com|muse\.ai|muse\.io|twitter\.com|x\.com|t\.co|tiktok\.com|discord\.gg|discord\.com|discordapp\.com|reddit\.com|linkedin\.com|pinterest\.com|snapchat\.com|whatsapp\.com|wa\.me|t\.me|telegram\.me|telegram\.org|open\.spotify\.com|spotify\.com|music\.apple\.com|podcasts\.apple\.com|itunes\.apple\.com|apps\.apple\.com|play\.google\.com|soundcloud\.com|deezer\.com|tidal\.com|pandora\.com|bandcamp\.com|shazam\.com|audiomack\.com|patreon\.com|buymeacoffee\.com|ko-fi\.com|kofi\.com|gofundme\.com|paypal\.com|stripe\.com|gumroad\.com|amazon\.com|amzn\.to|amzn\.in|flipkart\.com|shopify\.com|myshopify\.com|etsy\.com|accounts\.google\.com|support\.google\.com|policies\.google\.com|maps\.google\.com|withgoogle\.com|google\.com|googleapis\.com|googleusercontent\.com|gstatic\.com|w3\.org|schema\.org|mozilla\.org|apple\.com|wikipedia\.org|medium\.com|substack\.com|linktr\.ee|beacons\.ai|stan\.store|bento\.me|bio\.link|linkin\.bio|carrd\.co|taplink\.cc|lnk\.bio|solo\.to|campsite\.bio|hoo\.be|allmylinks\.com|notion\.so|docs\.google\.com|forms\.gle|drive\.google\.com|calendly\.com|twitch\.tv|kick\.com|store\.steampowered\.com|steampowered\.com|epicgames\.com|playstation\.com|xbox\.com|nintendo\.com)$/i;

  const BIO_LINK_HUB_HOST_RE =
    /(?:^|\.)(linktr\.ee|beacons\.ai|stan\.store|bento\.me|bio\.link|linkin\.bio|carrd\.co|taplink\.cc|lnk\.bio|solo\.to|campsite\.bio|hoo\.be|allmylinks\.com)$/i;

  const NON_GAME_SOCIAL_TITLE_RE =
    /^(threads|instagram|facebook|meta|meta ai|muse|youtube|youtube music|spotify|apple music|soundcloud|tiktok|x|twitter|discord|reddit|telegram|whatsapp|linktree|beacons|log in|sign up|page not found)$/i;

  const GAME_HOST_HINT_RE =
    /(?:itch\.io|poki\.com|crazygames\.com|quenq\.com|vercel\.app|netlify\.app|github\.io|pages\.dev|glitch\.me|replit\.app|replit\.dev|lovable\.app|bolt\.host|web\.app|firebaseapp\.com|codepen\.io|codesandbox\.io|stackblitz\.com|newgrounds\.com|gamejolt\.com|silvergames\.com|twoplayergames\.org|coolmathgames\.com|miniclip\.com|addictinggames\.com|kongregate\.com|lagged\.com|y8\.com|friv\.com|construct\.net|playcanvas\.com|patch\.gg|bumshi|vibezode|games\.|game\.|play\.)/i;

  const parseYouTubeVideoId = (rawUrl: string): string | null => {
    try {
      const u = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
      if (host === 'youtu.be') {
        const id = u.pathname.split('/').filter(Boolean)[0] ?? '';
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        const v = u.searchParams.get('v');
        if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
        const m = u.pathname.match(/^\/(?:shorts|live|embed|v)\/([a-zA-Z0-9_-]{11})(?:[/?#]|$)/);
        if (m?.[1]) return m[1];
      }
      return null;
    } catch {
      return null;
    }
  };

  const parseInstagramPost = (
    rawUrl: string
  ): { kind: 'reel' | 'p' | 'tv'; code: string; canonicalUrl: string } | null => {
    try {
      const u = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
      if (host !== 'instagram.com' && host !== 'instagr.am') return null;
      const parts = u.pathname.split('/').filter(Boolean);
      for (let i = 0; i < parts.length - 1; i++) {
        const seg = parts[i].toLowerCase();
        const code = parts[i + 1];
        if (
          (seg === 'reel' || seg === 'reels' || seg === 'p' || seg === 'tv') &&
          /^[a-zA-Z0-9_-]{5,32}$/.test(code)
        ) {
          const kind = seg === 'reels' ? 'reel' : seg;
          return {
            kind,
            code,
            canonicalUrl: `https://www.instagram.com/${kind}/${code}/`,
          };
        }
      }
      return null;
    } catch {
      return null;
    }
  };

  const parseYouTubeChannel = (
    rawUrl: string
  ): { canonicalUrl: string; channelId?: string; handle?: string } | null => {
    try {
      const u = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
      if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length === 0) return null;
      const first = parts[0];
      if (first.startsWith('@') && first.length >= 2) {
        return { canonicalUrl: `https://www.youtube.com/${first}`, handle: first };
      }
      if (first === 'channel' && parts[1] && /^UC[a-zA-Z0-9_-]{18,}$/.test(parts[1])) {
        return { canonicalUrl: `https://www.youtube.com/channel/${parts[1]}`, channelId: parts[1] };
      }
      if ((first === 'c' || first === 'user') && parts[1]) {
        return { canonicalUrl: `https://www.youtube.com/${first}/${parts[1]}`, handle: parts[1] };
      }
      // Bare vanity channel path like youtube.com/SomeCreator
      if (
        !/^(watch|shorts|live|embed|v|feed|results|playlist|redirect|premium|music|gaming|podcasts|account|channel|c|user)$/i.test(
          first
        ) &&
        /^[a-zA-Z0-9._-]{2,60}$/.test(first)
      ) {
        return { canonicalUrl: `https://www.youtube.com/${first}`, handle: first };
      }
      return null;
    } catch {
      return null;
    }
  };

  const parseInstagramProfile = (
    rawUrl: string
  ): { username: string; canonicalUrl: string } | null => {
    try {
      const u = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      const host = u.hostname.toLowerCase().replace(/^www\.|^m\./, '');
      if (host !== 'instagram.com' && host !== 'instagr.am') return null;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length === 0) return null;
      const first = parts[0];
      if (
        /^(reel|reels|p|tv|stories|explore|accounts|direct|about|legal|developer|directory|lite|nametag|privacy|session|terms|web)$/i.test(
          first
        )
      ) {
        return null;
      }
      if (/^[a-zA-Z0-9._]{1,30}$/.test(first)) {
        return {
          username: first,
          canonicalUrl: `https://www.instagram.com/${first}/`,
        };
      }
      return null;
    } catch {
      return null;
    }
  };

  const isBioLinkHubUrl = (rawUrl: string): boolean => {
    try {
      const u = new URL(rawUrl.trim().startsWith('http') ? rawUrl.trim() : `https://${rawUrl.trim()}`);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      return BIO_LINK_HUB_HOST_RE.test(host);
    } catch {
      return false;
    }
  };

  const extractBioHubLinksFromText = (rawText: string): string[] => {
    const text = decodeHtmlEntities(unescapeJsonSnippet(rawText));
    const found: string[] = [];
    const seen = new Set<string>();
    const re =
      /(?:https?:\/\/)?(?:www\.)?(?:linktr\.ee|beacons\.ai|stan\.store|bento\.me|bio\.link|linkin\.bio|carrd\.co|taplink\.cc|lnk\.bio|solo\.to|campsite\.bio|hoo\.be|allmylinks\.com)\/[^\s<>"'`\\)]+/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) && found.length < 6) {
      const cleaned = m[0].trim().replace(/[),.;:!?\]'"}>]+$/g, '');
      const full = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      const key = normalizeUrlKey(full);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      found.push(full);
    }
    return found;
  };

  const expandBioLinkHubs = async (hubUrls: string[]): Promise<string[]> => {
    const uniqueHubs = Array.from(new Set(hubUrls.filter((u) => isBioLinkHubUrl(u)))).slice(0, 4);
    if (uniqueHubs.length === 0) return [];
    const results = await Promise.allSettled(
      uniqueHubs.map((hub) =>
        safeFetchHtmlWithHeaders(
          hub,
          {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          MAX_FETCH_BYTES,
          8000
        )
      )
    );
    const extracted: string[] = [];
    for (const r of results) {
      if (r.status === 'fulfilled') {
        extracted.push(...extractCandidateUrlsFromText(r.value.html));
      }
    }
    return extracted;
  };

  const unwrapRedirectUrl = (raw: string): string => {
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      if (host === 'youtube.com' && u.pathname === '/redirect') {
        const target = u.searchParams.get('q');
        if (target && /^https?:\/\//i.test(target)) return target;
      }
      if ((host === 'l.instagram.com' || host === 'l.facebook.com' || host === 'lm.facebook.com') && u.searchParams.get('u')) {
        const target = u.searchParams.get('u')!;
        if (/^https?:\/\//i.test(target)) return target;
      }
      if (host === 'www.google.com' && u.pathname === '/url') {
        const target = u.searchParams.get('q') ?? u.searchParams.get('url');
        if (target && /^https?:\/\//i.test(target)) return target;
      }
    } catch {
      // Keep original
    }
    return raw;
  };

  const isCandidateGameHost = (rawUrl: string): boolean => {
    try {
      const u = new URL(rawUrl);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
      const host = u.hostname.toLowerCase().replace(/^www\./, '');
      if (!host || !host.includes('.')) return false;
      if (NON_GAME_HOST_RE.test(host)) return false;
      if (/\.(?:jpg|jpeg|png|gif|webp|avif|svg|mp4|webm|mov|mp3|wav|pdf|zip|css|js|json|ico|woff2?)$/i.test(u.pathname)) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const scoreGameUrl = (rawUrl: string): number => {
    let score = 0;
    try {
      const u = new URL(rawUrl);
      const host = u.hostname.toLowerCase();
      if (GAME_HOST_HINT_RE.test(host)) score += 10;
      if (/\/(?:play|game|games|g|demo|app|build|arcade)\b/i.test(u.pathname)) score += 5;
      if (u.pathname.length > 1 && u.pathname !== '/') score += 1;
      if (/\/(?:privacy|terms|contact|about|pricing|login|signup|blog|news|press|jobs|faq)\b/i.test(u.pathname)) {
        score -= 10;
      }
    } catch {
      return -100;
    }
    return score;
  };

  const unescapeJsonSnippet = (raw: string): string =>
    raw
      .replace(/\\u0026/gi, '&')
      .replace(/\\u003d/gi, '=')
      .replace(/\\u002f/gi, '/')
      .replace(/\\u003c/gi, '<')
      .replace(/\\u003e/gi, '>')
      .replace(/\\\//g, '/')
      .replace(/\\n/g, ' ')
      .replace(/\\"/g, '"');

  const extractCandidateUrlsFromText = (rawText: string): string[] => {
    const text = decodeHtmlEntities(unescapeJsonSnippet(rawText));
    const found: string[] = [];
    const seen = new Set<string>();

    const addUrl = (candidate: string) => {
      const cleaned = candidate.trim().replace(/[),.;:!?\]'"}>]+$/g, '');
      if (!cleaned) return;
      const withScheme = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      const unwrapped = unwrapRedirectUrl(withScheme);
      if (unwrapped.length < 10 || unwrapped.length > 350) return;
      if (!isCandidateGameHost(unwrapped)) return;
      const key = normalizeUrlKey(unwrapped);
      if (!key || seen.has(key)) return;
      seen.add(key);
      found.push(unwrapped);
    };

    const fullRe = /https?:\/\/[^\s<>"'`\\)]+/gi;
    let m: RegExpExecArray | null;
    while ((m = fullRe.exec(text)) && found.length < 40) {
      addUrl(m[0]);
    }

    // Catch bare game URLs mentioned without https:// (e.g. "Play at mygame.itch.io" or "play.example.com")
    const bareRe =
      /\b((?:[a-z0-9-]+\.)+(?:itch\.io|vercel\.app|netlify\.app|github\.io|pages\.dev|glitch\.me|replit\.app|lovable\.app|web\.app|firebaseapp\.com|poki\.com|crazygames\.com)(?:\/[^\s<>"'`\\)]*)?)/gi;
    while ((m = bareRe.exec(text)) && found.length < 40) {
      addUrl(m[1]);
    }

    return found.sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a));
  };

  const extractJsonObjectAfterMarker = (source: string, marker: string): Record<string, unknown> | null => {
    const idx = source.indexOf(marker);
    if (idx === -1) return null;
    const start = source.indexOf('{', idx + marker.length);
    if (start === -1) return null;
    let depth = 0;
    let inString = false;
    let escape = false;
    const maxEnd = Math.min(source.length, start + 600_000);
    for (let i = start; i < maxEnd; i++) {
      const ch = source[i];
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === '\\' && inString) {
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (inString) continue;
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          try {
            return JSON.parse(source.slice(start, i + 1)) as Record<string, unknown>;
          } catch {
            return null;
          }
        }
      }
    }
    return null;
  };

  const cleanSocialTitle = (raw: string | undefined, platform: 'YouTube' | 'Instagram'): string => {
    const s = stripTags(raw ?? '').trim();
    if (!s) return '';
    if (platform === 'Instagram') {
      if (/^(log\s*in|instagram|create an account|sign up)/i.test(s)) return '';
      if (/^instagram\s*[•·-]/i.test(s)) return '';
    }
    if (platform === 'YouTube') {
      if (/^(youtube|before you continue to youtube)$/i.test(s)) return '';
      return s.replace(/\s*-\s*YouTube$/i, '').trim();
    }
    return s;
  };

  const extractYouTubeContext = async (videoId: string) => {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    let title = '';
    let author = '';
    let description = '';
    let thumbnailUrl: string | undefined;
    let keywords: string[] = [];
    const rawUrls: string[] = [];

    const [oembedRes, pageRes] = await Promise.allSettled([
      safeFetchHtmlWithHeaders(
        oembedUrl,
        { 'User-Agent': BROWSER_UA, Accept: 'application/json' },
        64_000,
        7000
      ),
      safeFetchHtmlWithHeaders(
        watchUrl,
        {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+999;',
        },
        MAX_FETCH_BYTES,
        9000
      ),
    ]);

    if (oembedRes.status === 'fulfilled') {
      const data = safeParseJson<{
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      }>(oembedRes.value.html);
      if (data) {
        if (data.title) title = cleanSocialTitle(data.title, 'YouTube');
        if (data.author_name) author = stripTags(data.author_name).slice(0, 60);
        if (data.thumbnail_url) thumbnailUrl = resolveSafeHttpUrl(data.thumbnail_url, watchUrl, 500);
      }
    }

    if (pageRes.status === 'fulfilled') {
      const html = pageRes.value.html;
      const playerObj =
        extractJsonObjectAfterMarker(html, 'var ytInitialPlayerResponse =') ??
        extractJsonObjectAfterMarker(html, 'window["ytInitialPlayerResponse"] =') ??
        extractJsonObjectAfterMarker(html, 'ytInitialPlayerResponse =');

      const vd = (playerObj?.videoDetails ?? null) as
        | {
            title?: string;
            author?: string;
            shortDescription?: string;
            keywords?: string[];
            thumbnail?: { thumbnails?: Array<{ url?: string; width?: number }> };
          }
        | null;

      if (vd) {
        if (!title && typeof vd.title === 'string') title = cleanSocialTitle(vd.title, 'YouTube');
        if (!author && typeof vd.author === 'string') author = stripTags(vd.author).slice(0, 60);
        if (typeof vd.shortDescription === 'string') description = vd.shortDescription;
        if (Array.isArray(vd.keywords)) {
          keywords = vd.keywords.filter((k): k is string => typeof k === 'string').slice(0, 12);
        }
        const thumbs = vd.thumbnail?.thumbnails;
        if (!thumbnailUrl && Array.isArray(thumbs) && thumbs.length > 0) {
          const sorted = [...thumbs].sort((a, b) => (b.width ?? 0) - (a.width ?? 0));
          thumbnailUrl = resolveSafeHttpUrl(sorted[0]?.url, watchUrl, 500);
        }
      }

      if (!title) {
        title = cleanSocialTitle(
          extractMeta(html, 'property', 'og:title') ??
            extractMeta(html, 'name', 'title') ??
            html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1],
          'YouTube'
        );
      }
      if (!description) {
        description =
          extractMeta(html, 'property', 'og:description') ??
          extractMeta(html, 'name', 'description') ??
          '';
      }
      if (!thumbnailUrl) {
        thumbnailUrl = resolveSafeHttpUrl(
          extractMeta(html, 'property', 'og:image') ?? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          watchUrl,
          500
        );
      }

      if (description) rawUrls.push(...extractCandidateUrlsFromText(description));

      // Extract any YouTube redirect links embedded anywhere in the initial page payload
      const redirectMatches = html.match(/https?:\/\/(?:www\.)?youtube\.com\/redirect\?[^"'\\\s<>]+/gi) ?? [];
      for (const rm of redirectMatches.slice(0, 25)) {
        const clean = decodeHtmlEntities(unescapeJsonSnippet(rm));
        const target = unwrapRedirectUrl(clean);
        if (isCandidateGameHost(target)) rawUrls.push(target);
      }
    }

    if (!thumbnailUrl) {
      thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    }

    const seen = new Set<string>();
    const candidateUrls = rawUrls
      .filter((u) => {
        const k = normalizeUrlKey(u);
        if (!k || seen.has(k) || !isCandidateGameHost(u)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a))
      .slice(0, 12);

    return {
      platform: 'YouTube' as const,
      sourceUrl: watchUrl,
      title,
      author,
      description: description.slice(0, 3000),
      thumbnailUrl,
      keywords,
      candidateUrls,
    };
  };

  const extractInstagramContext = async (info: {
    kind: 'reel' | 'p' | 'tv';
    code: string;
    canonicalUrl: string;
  }) => {
    let title = '';
    let author = '';
    let description = '';
    let thumbnailUrl: string | undefined;
    const rawUrls: string[] = [];

    const embedUrl = `https://www.instagram.com/${info.kind === 'reel' ? 'reel' : 'p'}/${info.code}/embed/captioned/`;
    const [ogRes, embedRes] = await Promise.allSettled([
      safeFetchHtmlWithHeaders(
        info.canonicalUrl,
        {
          'User-Agent': SOCIAL_PREVIEW_UA,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        MAX_FETCH_BYTES,
        9000
      ),
      safeFetchHtmlWithHeaders(
        embedUrl,
        {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        MAX_FETCH_BYTES,
        9000
      ),
    ]);

    if (ogRes.status === 'fulfilled') {
      const html = ogRes.value.html;
      const ogTitle = cleanSocialTitle(extractMeta(html, 'property', 'og:title'), 'Instagram');
      const ogDesc = decodeHtmlEntities(extractMeta(html, 'property', 'og:description') ?? '').trim();
      const ogImg = resolveSafeHttpUrl(extractMeta(html, 'property', 'og:image'), info.canonicalUrl, 500);
      if (ogTitle) title = ogTitle;
      if (ogDesc && !/create an account or log in to instagram/i.test(ogDesc)) {
        description = ogDesc;
      }
      if (ogImg) thumbnailUrl = ogImg;

      const userMatch = (ogTitle || ogDesc).match(/@([a-zA-Z0-9._]{2,30})/);
      if (userMatch?.[1]) author = userMatch[1];

      if (ogDesc) rawUrls.push(...extractCandidateUrlsFromText(ogDesc));
      const captionMatches = html.match(/"caption"\s*:\s*\{\s*"text"\s*:\s*"((?:\\.|[^"\\]){4,1200})"/gi) ?? [];
      for (const cm of captionMatches.slice(0, 3)) {
        const inner = cm.match(/"text"\s*:\s*"((?:\\.|[^"\\]){4,1200})"/i)?.[1];
        if (inner) {
          const decoded = unescapeJsonSnippet(inner);
          if (decoded.length > description.length) description = decoded;
          rawUrls.push(...extractCandidateUrlsFromText(decoded));
        }
      }
    }

    if (embedRes.status === 'fulfilled') {
      const html = embedRes.value.html;
      const captionBlock = html.match(/class=["'][^"']*Caption["'][^>]*>([\s\S]{0,6000}?)<\/div>/i)?.[1];
      if (captionBlock) {
        const cleanCap = stripTags(captionBlock).slice(0, 2000);
        if (cleanCap.length > description.length) description = cleanCap;
        rawUrls.push(...extractCandidateUrlsFromText(captionBlock));
      }
      const imgMatch =
        html.match(/class=["'][^"']*EmbeddedMediaImage["'][^>]*src=["']([^"']+)["']/i)?.[1] ??
        html.match(/<img[^>]*src=["'](https:\/\/[^"']*(?:cdninstagram|fbcdn)[^"']*)["']/i)?.[1];
      if (!thumbnailUrl && imgMatch) {
        thumbnailUrl = resolveSafeHttpUrl(decodeHtmlEntities(imgMatch), info.canonicalUrl, 500);
      }
      const authorMatch =
        html.match(/class=["'][^"']*UsernameText["'][^>]*>([^<]+)</i)?.[1] ??
        html.match(/class=["'][^"']*HoverCardStatus["'][^>]*>([^<]+)</i)?.[1];
      if (!author && authorMatch) author = stripTags(authorMatch).slice(0, 60);

      // Extract external links wrapped by l.instagram.com
      const lInstaMatches = html.match(/https?:\/\/l\.instagram\.com\/\?[^"'\\\s<>]+/gi) ?? [];
      for (const lm of lInstaMatches.slice(0, 20)) {
        const unwrapped = unwrapRedirectUrl(decodeHtmlEntities(lm));
        if (isCandidateGameHost(unwrapped)) rawUrls.push(unwrapped);
      }
    }

    // If description is rich but title is generic/empty, craft a concise title clue from the first line
    if ((!title || /on instagram:/i.test(title)) && description) {
      const quoted = description.match(/:\s*["“]([^"”]{3,120})["”]/);
      if (quoted?.[1]) title = quoted[1].trim();
    }

    const seen = new Set<string>();
    const candidateUrls = rawUrls
      .filter((u) => {
        const k = normalizeUrlKey(u);
        if (!k || seen.has(k) || !isCandidateGameHost(u)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a))
      .slice(0, 12);

    return {
      platform: 'Instagram' as const,
      sourceUrl: info.canonicalUrl,
      code: info.code,
      title: title.slice(0, 160),
      author,
      description: description.slice(0, 3000),
      thumbnailUrl,
      keywords: [] as string[],
      candidateUrls,
    };
  };

  const extractYouTubeChannelContext = async (info: {
    canonicalUrl: string;
    channelId?: string;
    handle?: string;
  }) => {
    let channelId = info.channelId || '';
    let title = '';
    let author = info.handle || '';
    let description = '';
    let thumbnailUrl: string | undefined;
    const rawUrls: string[] = [];
    const bioHubUrls: string[] = [];
    const recentVideoTitles: string[] = [];

    const headers = {
      'User-Agent': BROWSER_UA,
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
      Cookie: 'CONSENT=YES+cb.20210328-17-p0.en+FX+999;',
    };

    const [mainRes, aboutRes] = await Promise.allSettled([
      safeFetchHtmlWithHeaders(info.canonicalUrl, headers, MAX_FETCH_BYTES, 9000),
      safeFetchHtmlWithHeaders(`${info.canonicalUrl.replace(/\/+$/, '')}/about`, headers, MAX_FETCH_BYTES, 9000),
    ]);

    const pages = [
      mainRes.status === 'fulfilled' ? mainRes.value.html : '',
      aboutRes.status === 'fulfilled' ? aboutRes.value.html : '',
    ].filter(Boolean);

    for (const html of pages) {
      if (!channelId) {
        const cid =
          html.match(/"externalId"\s*:\s*"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ??
          html.match(/"channelId"\s*:\s*"(UC[a-zA-Z0-9_-]{18,})"/)?.[1] ??
          html.match(/https?:\/\/www\.youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{18,})/)?.[1];
        if (cid) channelId = cid;
      }
      if (!title) {
        title = cleanSocialTitle(
          extractMeta(html, 'property', 'og:title') ??
            extractMeta(html, 'name', 'title') ??
            html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1],
          'YouTube'
        );
      }
      if (!description) {
        const d =
          extractMeta(html, 'property', 'og:description') ??
          extractMeta(html, 'name', 'description') ??
          '';
        if (d) description = decodeHtmlEntities(d);
      }
      if (!thumbnailUrl) {
        thumbnailUrl = resolveSafeHttpUrl(
          extractMeta(html, 'property', 'og:image'),
          info.canonicalUrl,
          500
        );
      }

      // Extract external links from YouTube redirect params & channel metadata JSON
      const redirectMatches = html.match(/https?:\/\/(?:www\.)?youtube\.com\/redirect\?[^"'\\\s<>]+/gi) ?? [];
      for (const rm of redirectMatches.slice(0, 40)) {
        const target = unwrapRedirectUrl(decodeHtmlEntities(unescapeJsonSnippet(rm)));
        if (isBioLinkHubUrl(target)) bioHubUrls.push(target);
        else if (isCandidateGameHost(target)) rawUrls.push(target);
      }

      const decoded = unescapeJsonSnippet(html);
      const extLinkMatches =
        decoded.match(/"channelExternalLinkViewModel"[\s\S]{0,600}?"url"\s*:\s*"(https?:\/\/[^"]+)"/gi) ?? [];
      for (const em of extLinkMatches.slice(0, 20)) {
        const inner = em.match(/"url"\s*:\s*"(https?:\/\/[^"]+)"/i)?.[1];
        if (!inner) continue;
        const target = unwrapRedirectUrl(decodeHtmlEntities(inner));
        if (isBioLinkHubUrl(target)) bioHubUrls.push(target);
        else if (isCandidateGameHost(target)) rawUrls.push(target);
      }

      if (description) {
        rawUrls.push(...extractCandidateUrlsFromText(description));
        bioHubUrls.push(...extractBioHubLinksFromText(description));
      }
    }

    // Fetch public YouTube channel RSS feed for recent video descriptions (often contain direct game links!)
    if (channelId) {
      try {
        const rssUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
        const rss = await safeFetchHtmlWithHeaders(
          rssUrl,
          { 'User-Agent': BROWSER_UA, Accept: 'application/atom+xml,application/xml,text/xml' },
          300_000,
          8000
        );
        const entryMatches = rss.html.match(/<entry>[\s\S]*?<\/entry>/gi) ?? [];
        for (const entry of entryMatches.slice(0, 15)) {
          const vt = stripTags(entry.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '').trim();
          const vd = decodeHtmlEntities(entry.match(/<media:description>([\s\S]*?)<\/media:description>/i)?.[1] ?? '');
          if (vt) recentVideoTitles.push(vt);
          if (vd) {
            rawUrls.push(...extractCandidateUrlsFromText(vd));
            bioHubUrls.push(...extractBioHubLinksFromText(vd));
          }
          if (!thumbnailUrl) {
            const thumb = entry.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1];
            if (thumb) thumbnailUrl = resolveSafeHttpUrl(thumb, info.canonicalUrl, 500);
          }
        }
        if (!title) {
          title = stripTags(rss.html.match(/<author>\s*<name>([\s\S]*?)<\/name>/i)?.[1] ?? '').trim();
        }
      } catch {
        // Ignore RSS failure
      }
    }

    // Expand any link-in-bio hubs (linktr.ee, beacons.ai, stan.store, etc.) to pull real game URLs
    if (bioHubUrls.length > 0) {
      rawUrls.push(...(await expandBioLinkHubs(bioHubUrls)));
    }

    const seen = new Set<string>();
    const candidateUrls = rawUrls
      .filter((u) => {
        const k = normalizeUrlKey(u);
        if (!k || seen.has(k) || !isCandidateGameHost(u)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a))
      .slice(0, 14);

    if (title && !author) author = title.slice(0, 60);

    return {
      platform: 'YouTube' as const,
      sourceUrl: info.canonicalUrl,
      title,
      author,
      description: [description, recentVideoTitles.length ? `Recent videos: ${recentVideoTitles.slice(0, 8).join(' | ')}` : '']
        .filter(Boolean)
        .join('\n')
        .slice(0, 3000),
      thumbnailUrl,
      keywords: recentVideoTitles.slice(0, 8),
      candidateUrls,
    };
  };

  const extractInstagramProfileContext = async (info: {
    username: string;
    canonicalUrl: string;
  }) => {
    let title = '';
    const author = info.username;
    let description = '';
    let thumbnailUrl: string | undefined;
    const rawUrls: string[] = [];
    const bioHubUrls: string[] = [];

    const [ogRes, webRes] = await Promise.allSettled([
      safeFetchHtmlWithHeaders(
        info.canonicalUrl,
        {
          'User-Agent': SOCIAL_PREVIEW_UA,
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        MAX_FETCH_BYTES,
        9000
      ),
      safeFetchHtmlWithHeaders(
        info.canonicalUrl,
        {
          'User-Agent': BROWSER_UA,
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
        MAX_FETCH_BYTES,
        9000
      ),
    ]);

    for (const r of [ogRes, webRes]) {
      if (r.status !== 'fulfilled') continue;
      const html = r.value.html;
      if (!title) {
        const ogTitle = cleanSocialTitle(extractMeta(html, 'property', 'og:title'), 'Instagram');
        if (ogTitle) title = ogTitle;
      }
      const ogDesc = decodeHtmlEntities(extractMeta(html, 'property', 'og:description') ?? '').trim();
      if (ogDesc && !/create an account or log in to instagram/i.test(ogDesc)) {
        if (ogDesc.length > description.length) description = ogDesc;
        rawUrls.push(...extractCandidateUrlsFromText(ogDesc));
        bioHubUrls.push(...extractBioHubLinksFromText(ogDesc));
      }
      if (!thumbnailUrl) {
        thumbnailUrl = resolveSafeHttpUrl(extractMeta(html, 'property', 'og:image'), info.canonicalUrl, 500);
      }

      // Extract biography & external_url / bio_links JSON fields when present
      const decoded = unescapeJsonSnippet(html);
      const bioMatch = decoded.match(/"biography"\s*:\s*"((?:\\.|[^"\\]){3,800})"/i)?.[1];
      if (bioMatch) {
        const cleanBio = unescapeJsonSnippet(bioMatch);
        if (cleanBio.length > description.length) description = cleanBio;
        rawUrls.push(...extractCandidateUrlsFromText(cleanBio));
        bioHubUrls.push(...extractBioHubLinksFromText(cleanBio));
      }

      const extMatches = decoded.match(/"(?:external_url|url)"\s*:\s*"(https?:\/\/[^"]+)"/gi) ?? [];
      for (const em of extMatches.slice(0, 30)) {
        const inner = em.match(/"(https?:\/\/[^"]+)"/i)?.[1];
        if (!inner) continue;
        const target = unwrapRedirectUrl(decodeHtmlEntities(inner));
        if (isBioLinkHubUrl(target)) bioHubUrls.push(target);
        else if (isCandidateGameHost(target)) rawUrls.push(target);
      }

      const lInstaMatches = html.match(/https?:\/\/l\.instagram\.com\/\?[^"'\\\s<>]+/gi) ?? [];
      for (const lm of lInstaMatches.slice(0, 25)) {
        const unwrapped = unwrapRedirectUrl(decodeHtmlEntities(lm));
        if (isBioLinkHubUrl(unwrapped)) bioHubUrls.push(unwrapped);
        else if (isCandidateGameHost(unwrapped)) rawUrls.push(unwrapped);
      }
    }

    // Expand any bio-link hubs (linktr.ee, beacons.ai, stan.store, etc.)
    if (bioHubUrls.length > 0) {
      rawUrls.push(...(await expandBioLinkHubs(bioHubUrls)));
    }

    const seen = new Set<string>();
    const candidateUrls = rawUrls
      .filter((u) => {
        const k = normalizeUrlKey(u);
        if (!k || seen.has(k) || !isCandidateGameHost(u)) return false;
        seen.add(k);
        return true;
      })
      .sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a))
      .slice(0, 14);

    return {
      platform: 'Instagram' as const,
      sourceUrl: info.canonicalUrl,
      title: title || `@${info.username}`,
      author,
      description: description.slice(0, 3000),
      thumbnailUrl,
      keywords: [info.username] as string[],
      candidateUrls,
    };
  };

  const findGameUrlsWithGeminiSearch = async (ctx: {
    platform: 'YouTube' | 'Instagram';
    sourceUrl: string;
    title?: string;
    author?: string;
    description?: string;
    keywords?: string[];
  }): Promise<string[]> => {
    if (!aiClient) return [];
    const hasClues = Boolean(ctx.title?.trim() || ctx.description?.trim() || ctx.author?.trim());
    const prompt = hasClues
      ? `Find the exact official playable browser/web game URL(s) created or showcased by this ${ctx.platform} channel/post/video.\n` +
        `Source link: ${ctx.sourceUrl}\n` +
        (ctx.title ? `Title/Channel: ${ctx.title}\n` : '') +
        (ctx.author ? `Creator/Handle: ${ctx.author}\n` : '') +
        (ctx.description ? `Description/Bio/Caption: ${ctx.description.slice(0, 1400)}\n` : '') +
        (ctx.keywords?.length ? `Keywords: ${ctx.keywords.join(', ')}\n` : '') +
        `Search the web for the real playable online/browser game URL(s) (e.g., official game website, itch.io, Poki, CrazyGames, vercel.app, netlify.app, github.io, quenq.com). ` +
        `NEVER return YouTube, YouTube Music, Instagram, Threads (threads.com/threads.net), Meta, Facebook, Muse, Spotify, TikTok, Reddit, or app-store links.`
      : `Look up this ${ctx.platform} link and identify the playable browser/web game(s) it showcases, then find their real playable web game URLs:\n${ctx.sourceUrl}\n` +
        `NEVER return YouTube, Music, Instagram, Threads, Meta, Facebook, Muse, Spotify, TikTok, or social media links—only playable game webpage URLs.`;

    try {
      const interaction = await aiClient.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const citedUrls: string[] = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && isCandidateGameHost(ann.url)) {
                  citedUrls.push(ann.url);
                }
              }
            }
          }
        }
      }

      const citedSet = new Set(citedUrls.map((u) => normalizeUrlKey(u)));
      const textUrls = extractCandidateUrlsFromText(interaction.output_text ?? '').filter((u) =>
        citedSet.has(normalizeUrlKey(u))
      );

      const seen = new Set<string>();
      const combined = [...textUrls, ...citedUrls]
        .filter((u) => {
          const k = normalizeUrlKey(u);
          if (!k || seen.has(k) || !isCandidateGameHost(u)) return false;
          seen.add(k);
          return true;
        })
        .sort((a, b) => scoreGameUrl(b) - scoreGameUrl(a));

      return combined.slice(0, 8);
    } catch (err) {
      console.error('Gemini grounded social game lookup failed:', err instanceof Error ? err.message : err);
      return [];
    }
  };

  const buildItemsFromVerifiedUrls = async (
    candidateUrls: string[],
    fallbackThumb?: string
  ): Promise<ExtractedCatalogItem[]> => {
    const unique = Array.from(new Set(candidateUrls)).slice(0, 8);
    const checks = await Promise.all(
      unique.map(async (u) => ({ url: u, check: await inspectPlayableGameUrl(u) }))
    );
    const playable = checks
      .filter((c) => c.check.playable && isCandidateGameHost(c.check.finalUrl))
      .slice(0, 8);
    if (playable.length === 0) return [];

    const fetched = await Promise.allSettled(
      playable.map(async (entry) => {
        const { html, finalUrl } = await safeFetchHtmlWithHeaders(
          entry.check.finalUrl,
          {
            'User-Agent': BROWSER_UA,
            Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
          },
          MAX_FETCH_BYTES,
          8000
        );
        if (!isCandidateGameHost(finalUrl)) {
          throw new Error('Redirected to non-game host');
        }
        const signals = extractSinglePageSignals(html, finalUrl);
        if (NON_GAME_SOCIAL_TITLE_RE.test((signals.title || '').trim())) {
          throw new Error('Non-game social page');
        }
        if (!signals.imageUrl && entry.check.ogImage) {
          signals.imageUrl = entry.check.ogImage;
        }
        const { item } = await enrichSingleWithGemini(
          signals,
          playable.length === 1 ? { minWords: 400, maxWords: 500 } : { minWords: 60, maxWords: 120 }
        );
        if (NON_GAME_SOCIAL_TITLE_RE.test((item.title || '').trim())) {
          throw new Error('Non-game social title');
        }
        const imageUrl =
          item.imageUrl ||
          entry.check.ogImage ||
          fallbackThumb ||
          (await captureScreenshotUrl(finalUrl));
        return {
          ...item,
          category: 'Game' as ProjectCategory,
          websiteUrl: finalUrl.slice(0, 300),
          ...(imageUrl ? { imageUrl } : {}),
        } satisfies ExtractedCatalogItem;
      })
    );

    const results: ExtractedCatalogItem[] = [];
    for (const r of fetched) {
      if (r.status === 'fulfilled' && r.value.title?.trim()) {
        results.push(r.value);
      }
    }
    return results;
  };

  app.post('/api/submit/fetch-link', requireVerifiedUser, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Please paste a game, app, or website link.' });
        return;
      }

      const normalizedInput = /^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`;
      await assertSafePublicUrl(normalizedInput);

      // 1. Dedicated YouTube handler: extract description/redirect links + grounded Search fallback
      const ytVideoId = parseYouTubeVideoId(normalizedInput);
      if (ytVideoId) {
        const ytCtx = await extractYouTubeContext(ytVideoId);
        let items =
          ytCtx.candidateUrls.length > 0
            ? await buildItemsFromVerifiedUrls(ytCtx.candidateUrls, ytCtx.thumbnailUrl)
            : [];

        if (items.length === 0) {
          const searchUrls = await findGameUrlsWithGeminiSearch(ytCtx);
          if (searchUrls.length > 0) {
            items = await buildItemsFromVerifiedUrls(searchUrls, ytCtx.thumbnailUrl);
          }
        }

        if (items.length > 0) {
          if (items.length === 1) {
            res.json({ mode: 'single', sourceUrl: ytCtx.sourceUrl, item: items[0] });
          } else {
            res.json({ mode: 'directory', sourceUrl: ytCtx.sourceUrl, items });
          }
          return;
        }

        res.status(400).json({
          error: ytCtx.title
            ? `Found "${ytCtx.title}" on YouTube, but no playable web game link was found in the video description.`
            : 'No playable web game link was found in that YouTube link. Try pasting the game URL directly.',
        });
        return;
      }

      // 1b. Dedicated YouTube Channel handler (@handle, /channel/UC..., /c/..., /user/...)
      const ytChannel = parseYouTubeChannel(normalizedInput);
      if (ytChannel) {
        const chCtx = await extractYouTubeChannelContext(ytChannel);
        let items =
          chCtx.candidateUrls.length > 0
            ? await buildItemsFromVerifiedUrls(chCtx.candidateUrls, chCtx.thumbnailUrl)
            : [];

        if (items.length === 0) {
          const searchUrls = await findGameUrlsWithGeminiSearch(chCtx);
          if (searchUrls.length > 0) {
            items = await buildItemsFromVerifiedUrls(searchUrls, chCtx.thumbnailUrl);
          }
        }

        if (items.length > 0) {
          if (items.length === 1) {
            res.json({ mode: 'single', sourceUrl: chCtx.sourceUrl, item: items[0] });
          } else {
            res.json({ mode: 'directory', sourceUrl: chCtx.sourceUrl, items });
          }
          return;
        }

        res.status(400).json({
          error: chCtx.title
            ? `Checked "${chCtx.title}" on YouTube, but no playable web game links were found in the channel bio or recent video descriptions. Try pasting a direct game link.`
            : 'No playable web game links were found on that YouTube channel. Try pasting a specific video or direct game link.',
        });
        return;
      }

      // 2. Dedicated Instagram Post/Reel handler: OpenGraph + public embed caption + bio-link expansion + grounded Search fallback
      const igInfo = parseInstagramPost(normalizedInput);
      if (igInfo) {
        const igCtx = await extractInstagramContext(igInfo);
        const hubLinks = extractBioHubLinksFromText(igCtx.description);
        const extraUrls = hubLinks.length > 0 ? await expandBioLinkHubs(hubLinks) : [];
        const allCandidates = [...igCtx.candidateUrls, ...extraUrls].filter((u) => isCandidateGameHost(u));
        let items =
          allCandidates.length > 0
            ? await buildItemsFromVerifiedUrls(allCandidates, igCtx.thumbnailUrl)
            : [];

        if (items.length === 0) {
          const searchUrls = await findGameUrlsWithGeminiSearch(igCtx);
          if (searchUrls.length > 0) {
            items = await buildItemsFromVerifiedUrls(searchUrls, igCtx.thumbnailUrl);
          }
        }

        if (items.length > 0) {
          if (items.length === 1) {
            res.json({ mode: 'single', sourceUrl: igCtx.sourceUrl, item: items[0] });
          } else {
            res.json({ mode: 'directory', sourceUrl: igCtx.sourceUrl, items });
          }
          return;
        }

        res.status(400).json({
          error: igCtx.title || igCtx.description
            ? 'Read that Instagram post, but no playable web game link was found. Try pasting the game URL directly.'
            : 'Instagram hid that post caption and no matching web game was found. Try pasting the game URL directly.',
        });
        return;
      }

      // 2b. Dedicated Instagram Profile/Channel handler (instagram.com/username/)
      const igProfile = parseInstagramProfile(normalizedInput);
      if (igProfile) {
        const pCtx = await extractInstagramProfileContext(igProfile);
        let items =
          pCtx.candidateUrls.length > 0
            ? await buildItemsFromVerifiedUrls(pCtx.candidateUrls, pCtx.thumbnailUrl)
            : [];

        if (items.length === 0) {
          const searchUrls = await findGameUrlsWithGeminiSearch(pCtx);
          if (searchUrls.length > 0) {
            items = await buildItemsFromVerifiedUrls(searchUrls, pCtx.thumbnailUrl);
          }
        }

        if (items.length > 0) {
          if (items.length === 1) {
            res.json({ mode: 'single', sourceUrl: pCtx.sourceUrl, item: items[0] });
          } else {
            res.json({ mode: 'directory', sourceUrl: pCtx.sourceUrl, items });
          }
          return;
        }

        res.status(400).json({
          error: `Checked @${igProfile.username} on Instagram, but Instagram did not expose any playable web game links. Paste the creator's link-in-bio or game URL directly.`,
        });
        return;
      }

      // 2c. Direct Link-in-Bio Hub handler (linktr.ee, beacons.ai, stan.store, etc.)
      if (isBioLinkHubUrl(normalizedInput)) {
        const bioUrls = await expandBioLinkHubs([normalizedInput]);
        const filtered = bioUrls.filter((u) => isCandidateGameHost(u));
        const items = filtered.length > 0 ? await buildItemsFromVerifiedUrls(filtered) : [];
        if (items.length > 0) {
          if (items.length === 1) {
            res.json({ mode: 'single', sourceUrl: normalizedInput, item: items[0] });
          } else {
            res.json({ mode: 'directory', sourceUrl: normalizedInput, items });
          }
          return;
        }
        res.status(400).json({
          error: 'No playable web game links were found on that bio link page.',
        });
        return;
      }

      // 3. Standard game / website / directory handler (strictly excludes Threads, Meta, Music, and social hosts)
      if (!isCandidateGameHost(normalizedInput)) {
        res.status(400).json({
          error:
            'That link points to a social or media platform, not a playable web game. Paste a game URL, link-in-bio, YouTube video/channel, or Instagram post/profile.',
        });
        return;
      }

      const { html, finalUrl } = await safeFetchHtml(normalizedInput);
      if (!isCandidateGameHost(finalUrl)) {
        res.status(400).json({
          error:
            'That link redirected to a social or media platform instead of a playable web game. Paste the direct game URL instead.',
        });
        return;
      }

      const sourceKey = normalizeUrlKey(finalUrl);
      const allCandidates = extractSiteCandidates(html, finalUrl).filter(
        (c) => normalizeUrlKey(c.websiteUrl) !== sourceKey && isCandidateGameHost(c.websiteUrl)
      );

      // Multi-game website / directory mode: discover all games and verify each link is a real playable page
      if (allCandidates.length >= 2) {
        const { items, warning } = await enrichCrawlWithGemini(allCandidates, finalUrl);
        const checks = await Promise.all(
          items.map(async (item) => ({
            item,
            check: await inspectPlayableGameUrl(item.websiteUrl),
          }))
        );
        const workingItems = checks
          .filter(
            (c) =>
              c.check.playable &&
              isCandidateGameHost(c.check.finalUrl) &&
              !NON_GAME_SOCIAL_TITLE_RE.test((c.item.title || '').trim())
          )
          .map((c) => ({
            ...c.item,
            websiteUrl: c.check.finalUrl.slice(0, 300),
            ...(c.item.imageUrl
              ? { imageUrl: c.item.imageUrl }
              : c.check.ogImage
                ? { imageUrl: c.check.ogImage }
                : {}),
          }));
        const skippedBrokenCount = checks.length - workingItems.length;

        if (workingItems.length > 0) {
          res.json({
            mode: 'directory',
            sourceUrl: finalUrl,
            items: workingItems,
            checkedCount: checks.length,
            skippedBrokenCount,
            ...(warning ? { warning } : {}),
          });
          return;
        }
      }

      // Single game / app page mode: extract details + 400-500 word prompt + screenshot
      const signals = extractSinglePageSignals(html, finalUrl);
      const screenshotPromise = signals.imageUrl
        ? Promise.resolve(signals.imageUrl)
        : captureScreenshotUrl(finalUrl);
      const [enrichResult, resolvedImageUrl] = await Promise.all([
        enrichSingleWithGemini(signals, { minWords: 400, maxWords: 500 }),
        screenshotPromise,
      ]);
      if (NON_GAME_SOCIAL_TITLE_RE.test((enrichResult.item.title || '').trim())) {
        res.status(400).json({
          error:
            'No playable web game was found at that link. Try pasting the direct game URL instead.',
        });
        return;
      }
      const finalItem: ExtractedCatalogItem = {
        ...enrichResult.item,
        ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      };
      res.json({
        mode: 'single',
        sourceUrl: finalUrl,
        item: finalItem,
        ...(enrichResult.warning ? { warning: enrichResult.warning } : {}),
      });
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not fetch details from that link.',
      });
    }
  });

  app.post('/api/admin/extract-url', requireVerifiedOwner, async (req: AuthedRequest, res: Response) => {
    try {
      const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
      if (!rawUrl.trim()) {
        res.status(400).json({ error: 'Please provide a game, app, or dashboard URL.' });
        return;
      }
      const { html, finalUrl } = await safeFetchHtml(rawUrl);
      const signals = extractSinglePageSignals(html, finalUrl);
      const screenshotPromise = signals.imageUrl
        ? Promise.resolve(signals.imageUrl)
        : captureScreenshotUrl(finalUrl);
      const [enrichResult, resolvedImageUrl] = await Promise.all([
        enrichSingleWithGemini(signals, { minWords: 400, maxWords: 500 }),
        screenshotPromise,
      ]);
      const finalItem: ExtractedCatalogItem = {
        ...enrichResult.item,
        ...(resolvedImageUrl ? { imageUrl: resolvedImageUrl } : {}),
      };
      res.json({ item: finalItem, ...(enrichResult.warning ? { warning: enrichResult.warning } : {}) });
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

  // --- Technical SEO & Performance Delivery Layer ---
  const SITE_ORIGIN = 'https://vibezode.com';
  const SITE_NAME = 'VibeZode';
  const DEFAULT_TITLE = 'VibeZode – Play Free Browser Games & Discover AI Prompts';
  const DEFAULT_DESC =
    'Discover free browser games, AI-built apps and creative prompts on VibeZode. Play instantly, explore new projects and build your own with AI.';

  interface SeoCatalogEntry {
    slug: string;
    title: string;
    category: 'Game' | 'App' | 'Dashboard';
    genre: string;
    description: string;
    author: string;
    imageUrl?: string;
    lastmod?: string;
  }

  interface SeoBlogEntry {
    slug: string;
    title: string;
    excerpt: string;
    content: string;
    category: string;
    authorName: string;
    coverImageUrl?: string;
    seoTitle?: string;
    metaDescription?: string;
    publishedAt?: string;
    updatedAt?: string;
  }

  const slugifyServer = (raw: string): string =>
    raw
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96);

  const escapeXml = (s: string): string =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const escapeAttr = (s: string): string =>
    s
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // Load real bundled catalog JSONs once for dynamic sitemap & SSR meta injection
  const seoCatalog: SeoCatalogEntry[] = (() => {
    const entries: SeoCatalogEntry[] = [];
    const seenSlugs = new Set<string>();
    const addEntry = (item: SeoCatalogEntry) => {
      if (!item.slug || !item.title || seenSlugs.has(`${item.category}:${item.slug}`)) return;
      seenSlugs.add(`${item.category}:${item.slug}`);
      entries.push(item);
    };

    const readJsonArray = (relPath: string): Array<Record<string, unknown>> => {
      try {
        const full = path.join(__dirname, relPath);
        if (!fs.existsSync(full)) return [];
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
        return Array.isArray(parsed) ? (parsed as Array<Record<string, unknown>>) : [];
      } catch {
        return [];
      }
    };

    // Core hand-built entries
    addEntry({
      slug: 'orbital-drift',
      title: 'Orbital Drift',
      category: 'Game',
      genre: 'Arcade',
      description: 'Gravity-slingshot arcade game played inside a sunlit planetary orbit.',
      author: 'Maya Lin',
      imageUrl: `${SITE_ORIGIN}/src/assets/images/game_orbital_arcade_1798351921128.webp`,
    });
    addEntry({
      slug: 'tactile-grid',
      title: 'Tactile Grid',
      category: 'Game',
      genre: 'Puzzle',
      description: 'Architectural light-conduit puzzle built from rotating frosted blocks.',
      author: 'Devon Patel',
      imageUrl: `${SITE_ORIGIN}/src/assets/images/game_isometric_puzzle_1798351922592.webp`,
    });
    addEntry({
      slug: 'small-magic',
      title: 'Small Magic',
      category: 'Game',
      genre: 'Action',
      description: 'Staff magic in a painted meadow with fifteen spells, online wizard duels, and Hyperion.',
      author: '@blendi',
      imageUrl: 'https://cdn.patch.gg/media/levels/85/23/85233893e2cb0c54f71ddbd97b5183f2bc3cca6f67ebc08f39888d23517382ca/1280.webp',
    });

    const gameFiles = [
      { file: 'src/data/marvelGames.json', genreDefault: 'Marvel' },
      { file: 'src/data/indianGames.json', genreDefault: 'Indian Games' },
      { file: 'src/data/superheroTwitter3dGames.json', genreDefault: 'Superhero' },
      { file: 'src/data/importedGames.json', genreDefault: 'Arcade' },
      { file: 'src/data/promptshippedGames.json', genreDefault: 'Arcade' },
      { file: 'src/data/vibegamerMultiplayer.json', genreDefault: 'Multiplayer' },
    ];
    for (const { file, genreDefault } of gameFiles) {
      for (const row of readJsonArray(file)) {
        if (row.collection === 'Twitter Pick') continue;
        const title = typeof row.title === 'string' ? row.title.trim() : '';
        if (!title) continue;
        const slug = slugifyServer(title) || (typeof row.slug === 'string' ? slugifyServer(row.slug) : '');
        const img = typeof row.imageUrl === 'string' && /^https?:\/\//i.test(row.imageUrl) ? row.imageUrl : undefined;
        const rawDesc = typeof row.description === 'string' ? row.description.trim() : '';
        const genre =
          typeof row.genre === 'string' && row.genre.trim()
            ? row.genre.trim()
            : genreDefault;
        addEntry({
          slug,
          title,
          category: 'Game',
          genre,
          description: rawDesc.slice(0, 160) || `Play ${title} free in your browser on VibeZode.`,
          author: typeof row.author === 'string' ? row.author : 'VibeZode',
          imageUrl: img,
          lastmod: typeof row.added === 'string' ? row.added.slice(0, 10) : undefined,
        });
      }
    }

    for (const row of readJsonArray('src/data/vibemodeApps.json')) {
      const title = typeof row.title === 'string' ? row.title.trim() : '';
      if (!title) continue;
      const slug = slugifyServer(title) || (typeof row.slug === 'string' ? slugifyServer(row.slug) : '');
      const category: 'App' | 'Dashboard' = row.category === 'Dashboard' ? 'Dashboard' : 'App';
      const img = typeof row.imageUrl === 'string' && /^https?:\/\//i.test(row.imageUrl) ? row.imageUrl : undefined;
      const rawDesc = typeof row.description === 'string' ? row.description.trim() : '';
      addEntry({
        slug,
        title,
        category,
        genre: typeof row.segment === 'string' ? row.segment : category,
        description: rawDesc.slice(0, 160) || `Explore ${title} and its AI build prompt on VibeZode.`,
        author: typeof row.author === 'string' ? row.author : 'VibeZode',
        imageUrl: img,
        lastmod: typeof row.added === 'string' ? row.added.slice(0, 10) : undefined,
      });
    }

    return entries;
  })();

  const seoByGameSlug = new Map<string, SeoCatalogEntry>();
  const seoByAppSlug = new Map<string, SeoCatalogEntry>();
  const seoGenres = new Map<string, { label: string; count: number }>();
  for (const item of seoCatalog) {
    if (item.category === 'Game') {
      seoByGameSlug.set(item.slug, item);
      const gs = slugifyServer(item.genre);
      if (gs) {
        const prev = seoGenres.get(gs);
        seoGenres.set(gs, { label: item.genre, count: (prev?.count ?? 0) + 1 });
      }
    } else {
      seoByAppSlug.set(item.slug, item);
    }
  }

  // Fetch published blog posts via Firestore public REST API (5-min cache, graceful offline fallback)
  let cachedBlogPosts: { ts: number; items: SeoBlogEntry[] } = { ts: 0, items: [] };
  const BLOG_CACHE_MS = 5 * 60 * 1000;
  const fsDatabaseId = (() => {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8')) as {
        firestoreDatabaseId?: string;
      };
      return raw.firestoreDatabaseId || '(default)';
    } catch {
      return '(default)';
    }
  })();

  const fetchPublishedBlogForSeo = async (): Promise<SeoBlogEntry[]> => {
    if (Date.now() - cachedBlogPosts.ts < BLOG_CACHE_MS) {
      return cachedBlogPosts.items;
    }
    if (!firebaseConfig.projectId) {
      cachedBlogPosts = { ts: Date.now(), items: [] };
      return [];
    }
    try {
      const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(fsDatabaseId)}/documents:runQuery`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'blogPosts' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'status' },
                op: 'EQUAL',
                value: { stringValue: 'published' },
              },
            },
            limit: 100,
          },
        }),
        signal: AbortSignal.timeout(4000),
      });
      if (!resp.ok) {
        cachedBlogPosts = { ts: Date.now(), items: [] };
        return [];
      }
      const rows = (await resp.json()) as Array<{
        document?: { name?: string; fields?: Record<string, { stringValue?: string }>; updateTime?: string };
      }>;
      const items: SeoBlogEntry[] = [];
      for (const row of rows) {
        const f = row.document?.fields;
        if (!f) continue;
        const slug = f.slug?.stringValue?.trim();
        const title = f.title?.stringValue?.trim();
        if (!slug || !title) continue;
        items.push({
          slug,
          title,
          excerpt: f.excerpt?.stringValue?.trim() ?? '',
          content: f.content?.stringValue?.trim() ?? '',
          category: f.category?.stringValue?.trim() ?? 'Gaming',
          authorName: f.authorName?.stringValue?.trim() ?? 'VibeZode Team',
          coverImageUrl: f.coverImageUrl?.stringValue?.trim() || undefined,
          seoTitle: f.seoTitle?.stringValue?.trim() || undefined,
          metaDescription: f.metaDescription?.stringValue?.trim() || undefined,
          publishedAt: f.publishedAt?.stringValue?.trim() || undefined,
          updatedAt: row.document?.updateTime,
        });
      }
      cachedBlogPosts = { ts: Date.now(), items };
      return items;
    } catch {
      cachedBlogPosts = { ts: Date.now(), items: [] };
      return [];
    }
  };

  // Native Node zlib Brotli/Gzip response compression for text payloads (zero extra deps)
  app.use((req: Request, res: Response, next: NextFunction) => {
    const accept = String(req.headers['accept-encoding'] ?? '');
    const useBr = /\bbr\b/.test(accept);
    const useGzip = /\bgzip\b/.test(accept);
    if (!useBr && !useGzip) {
      next();
      return;
    }
    const origSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      if (res.headersSent || body === undefined || body === null) {
        return origSend(body as never);
      }
      const ctype = String(res.getHeader('Content-Type') ?? '').toLowerCase();
      const isCompressible =
        ctype.includes('text/') ||
        ctype.includes('application/json') ||
        ctype.includes('application/xml') ||
        ctype.includes('application/javascript') ||
        ctype.includes('image/svg+xml');
      if (!isCompressible) {
        return origSend(body as never);
      }
      const buf = Buffer.isBuffer(body)
        ? body
        : typeof body === 'string'
          ? Buffer.from(body, 'utf8')
          : null;
      if (!buf || buf.length < 1024) {
        return origSend(body as never);
      }
      res.setHeader('Vary', 'Accept-Encoding');
      if (useBr) {
        const compressed = zlib.brotliCompressSync(buf, {
          params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
        });
        res.setHeader('Content-Encoding', 'br');
        res.setHeader('Content-Length', String(compressed.length));
        return origSend(compressed as never);
      }
      const compressed = zlib.gzipSync(buf, { level: 6 });
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Content-Length', String(compressed.length));
      return origSend(compressed as never);
    }) as Response['send'];
    next();
  });

  // Auto-updating live AI prompting, web coding, vibe coding & AI tools feed (allowlisted HTTPS RSS/Atom only, 30-min cache)
  const LIVE_NEWS_FEEDS: Array<{ url: string; sourceName: string; defaultCategory: string }> = [
    { url: 'https://hnrss.org/newest?q=vibe+coding+OR+AI+agent+OR+coding+agent&count=12', sourceName: 'Hacker News', defaultCategory: 'Vibe Coding' },
    { url: 'https://hnrss.org/newest?q=prompting+OR+web+coding+OR+AI+tool&count=12', sourceName: 'Hacker News', defaultCategory: 'AI Prompts' },
    { url: 'https://hnrss.org/newest?q=Cursor+OR+Claude+Code+OR+Codex+OR+Gemini&count=10', sourceName: 'Hacker News', defaultCategory: 'Vibe Coding' },
    { url: 'https://techcrunch.com/category/artificial-intelligence/feed/', sourceName: 'TechCrunch', defaultCategory: 'AI Prompts' },
    { url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml', sourceName: 'The Verge', defaultCategory: 'Vibe Coding' },
    { url: 'https://hnrss.org/newest?q=AI+game+OR+browser+game+OR+WebGL+OR+Three.js&count=10', sourceName: 'Hacker News', defaultCategory: 'AI Games' },
    { url: 'https://www.theverge.com/rss/games/index.xml', sourceName: 'The Verge', defaultCategory: 'AI Games' },
  ];
  const AI_TOPIC_RE =
    /\b(ai|llm|gpt|claude|gemini|openai|anthropic|cursor|codex|copilot|windsurf|replit|agent|agentic|mcp|prompt|prompting|vibe cod|web cod|coding|developer|programming|frontend|react|typescript|javascript|css|tailwind|html|api|sdk|workflow|tool|model|ide|builder|game|games|gaming|gamedev|webgl|three\.js|phaser|godot|unity|rpg|arcade|multiplayer|indie)\b/i;
  const NOISE_TITLE_RE =
    /\b(favorite scoops|pop-ups in your google docs|fbi|lawsuit|layoff|salary|stock price|acquisition rumor|celebrity|dating)\b/i;
  interface CachedLiveNewsItem {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    content: string;
    category: string;
    tags: string[];
    coverImage?: string;
    coverImageAlt: string;
    authorName: string;
    sourceName: string;
    externalUrl: string;
    publishedAt?: string;
    readingTimeMinutes: number;
  }
  let cachedLiveNews: { ts: number; items: CachedLiveNewsItem[]; updatedAt: string } | null = null;
  const LIVE_NEWS_TTL_MS = 30 * 60 * 1000;

  const stripXmlTags = (raw: string): string =>
    raw
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&#8217;/g, "'")
      .replace(/&#8220;|&#8221;/g, '"')
      .replace(/&#8211;|&#8212;/g, '–')
      .replace(/&#8230;/g, '...')
      .replace(/\s+/g, ' ')
      .trim();

  const pickXmlTag = (block: string, tag: string): string => {
    const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
    return m ? stripXmlTags(m[1]) : '';
  };

  const extractFeedParagraphs = (rawHtml: string): string[] => {
    const unwrapped = rawHtml.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    const matches = unwrapped.match(/<p[^>]*>[\s\S]*?<\/p>/gi);
    if (matches && matches.length > 0) {
      return matches
        .map((p) => stripXmlTags(p))
        .map((p) =>
          p
            .replace(/Article URL:\s*\S+/gi, '')
            .replace(/Comments URL:\s*\S+/gi, '')
            .replace(/Points:\s*\d+/gi, '')
            .replace(/#\s*Comments:\s*\d+/gi, '')
            .trim()
        )
        .filter((p) => p.length >= 25 && !/^read more\b/i.test(p))
        .slice(0, 10);
    }
    const plain = stripXmlTags(unwrapped)
      .replace(/Article URL:\s*\S+/gi, '')
      .replace(/Comments URL:\s*\S+/gi, '')
      .replace(/Points:\s*\d+/gi, '')
      .replace(/#\s*Comments:\s*\d+/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    return plain.length >= 25 ? [plain] : [];
  };

  const decodeUrlEntities = (raw: string): string =>
    raw
      .replace(/&#0*38;|&#x0*26;|&amp;/gi, '&')
      .trim();

  const pickAtomLink = (block: string): string => {
    const attrMatch = block.match(/<link[^>]+href=["'](https?:\/\/[^"']+)["'][^>]*\/?>/i);
    if (attrMatch) return decodeUrlEntities(attrMatch[1]);
    const textLink = pickXmlTag(block, 'link');
    return /^https?:\/\//i.test(textLink) ? decodeUrlEntities(textLink) : '';
  };

  const pickFeedImage = (block: string): string | undefined => {
    const media = block.match(/<(?:media:content|media:thumbnail|enclosure)[^>]+url=["'](https:\/\/[^"']+)["'][^>]*\/?>/i);
    if (media && /\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(media[1])) {
      return decodeUrlEntities(media[1]);
    }
    const imgInHtml = block.match(/<img[^>]+src=["'](https:\/\/[^"']+)["']/i);
    if (imgInHtml) return decodeUrlEntities(imgInHtml[1]);
    return undefined;
  };

  const classifyNewsCategory = (title: string, excerpt: string, fallback: string): string => {
    const hay = `${title} ${excerpt}`.toLowerCase();
    if (/\b(vibe cod|coding agent|cursor|claude code|codex|windsurf|replit agent|ai agent|agentic|mcp)\b/.test(hay)) return 'Vibe Coding';
    if (/\b(prompt|prompting|system prompt|context engineer)\b/.test(hay)) return 'AI Prompts';
    if (/\b(tutorial|guide|how to|learn|walkthrough)\b/.test(hay)) return 'Tutorials';
    return fallback;
  };

  const slugFromTitle = (title: string): string =>
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 72) || 'ai-news';

  async function fetchSingleFeed(feed: { url: string; sourceName: string; defaultCategory: string }): Promise<CachedLiveNewsItem[]> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    try {
      const resp = await fetch(feed.url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'VibeZode-NewsReader/1.0 (+https://vibezode.com)' },
      });
      if (!resp.ok) return [];
      const xml = await resp.text();
      const blocks = xml.match(/<(?:item|entry)(?:\s[^>]*)?>[\s\S]*?<\/(?:item|entry)>/gi) ?? [];
      const items: CachedLiveNewsItem[] = [];
      for (const block of blocks.slice(0, 10)) {
        const title = pickXmlTag(block, 'title').slice(0, 140);
        const externalUrl = pickAtomLink(block);
        if (!title || !/^https?:\/\//i.test(externalUrl)) continue;
        if (NOISE_TITLE_RE.test(title)) continue;
        const rawBlockMatch =
          block.match(/<content:encoded(?:\s[^>]*)?>([\s\S]*?)<\/content:encoded>/i) ||
          block.match(/<content(?:\s[^>]*)?>([\s\S]*?)<\/content>/i) ||
          block.match(/<description(?:\s[^>]*)?>([\s\S]*?)<\/description>/i) ||
          block.match(/<summary(?:\s[^>]*)?>([\s\S]*?)<\/summary>/i);
        const paragraphs = rawBlockMatch ? extractFeedParagraphs(rawBlockMatch[1]) : [];
        const lead = paragraphs[0] ?? '';
        if (!AI_TOPIC_RE.test(`${title} ${lead}`)) continue;
        const excerpt = lead.length >= 16
          ? (lead.length > 180 ? `${lead.slice(0, 177).trim()}...` : lead)
          : `Latest coverage from ${feed.sourceName} on AI prompting, web coding, and AI tools.`;
        const pubRaw = pickXmlTag(block, 'pubDate') || pickXmlTag(block, 'updated') || pickXmlTag(block, 'published');
        const parsedTs = pubRaw ? Date.parse(pubRaw) : NaN;
        const publishedAt = Number.isFinite(parsedTs) ? new Date(parsedTs).toISOString() : undefined;
        const category = classifyNewsCategory(title, excerpt, feed.defaultCategory);
        const coverImage = pickFeedImage(block);

        const bodyParts: string[] = [];
        bodyParts.push('## Summary');
        if (paragraphs.length > 0) {
          for (const para of paragraphs) bodyParts.push(para);
        } else {
          bodyParts.push(
            `This headline was pulled automatically from **${feed.sourceName}** as part of VibeZode's AI prompting, web coding, and AI tools digest.`
          );
        }
        bodyParts.push('## Why It Matters for Builders');
        bodyParts.push(
          'Shifts in AI models, prompting workflows, coding agents, and web tooling directly shape how developers design, build, and ship modern web apps faster.'
        );
        bodyParts.push(`## Source`);
        bodyParts.push(`Originally reported by **${feed.sourceName}**. [View original reference](${externalUrl})`);

        const content = bodyParts.join('\n\n');
        const words = content.trim().split(/\s+/).filter(Boolean).length;
        const readingTimeMinutes = Math.max(2, Math.min(12, Math.ceil(words / 200)));

        const fallbackCover = pickFallbackBlogCover(title, category);
        const finalCoverImage = coverImage || fallbackCover;

        items.push({
          id: `live-${feed.sourceName.toLowerCase().replace(/\s+/g, '-')}-${slugFromTitle(title).slice(0, 32)}`,
          slug: slugFromTitle(title),
          title,
          excerpt,
          content,
          category,
          tags: ['AI News', feed.sourceName, category],
          coverImage: finalCoverImage,
          coverImageAlt: `${title} (${feed.sourceName})`,
          authorName: feed.sourceName,
          sourceName: feed.sourceName,
          externalUrl,
          ...(publishedAt ? { publishedAt } : {}),
          readingTimeMinutes,
        });
      }
      return items;
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  let liveNewsInFlight: Promise<{ items: CachedLiveNewsItem[]; updatedAt: string }> | null = null;

  async function refreshLiveNews(): Promise<{ items: CachedLiveNewsItem[]; updatedAt: string }> {
    if (liveNewsInFlight) return liveNewsInFlight;
    liveNewsInFlight = (async () => {
      const settled = await Promise.allSettled(LIVE_NEWS_FEEDS.map((f) => fetchSingleFeed(f)));
      const seenUrls = new Set<string>();
      const combined: CachedLiveNewsItem[] = [];
      for (const r of settled) {
        if (r.status !== 'fulfilled') continue;
        for (const item of r.value) {
          const key = item.externalUrl.replace(/\/+$/, '').toLowerCase();
          if (seenUrls.has(key)) continue;
          seenUrls.add(key);
          combined.push(item);
        }
      }
      combined.sort((a, b) => {
        const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
        const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
        return tb - ta;
      });
      const gameItems = combined.filter((item) => item.category === 'AI Games').slice(0, 8);
      const aiItems = combined.filter((item) => item.category !== 'AI Games').slice(0, 16);
      const top = [...aiItems, ...gameItems].sort((a, b) => {
        const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0;
        const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0;
        return tb - ta;
      });
      const updatedAt = new Date().toISOString();
      if (top.length > 0 || !cachedLiveNews) {
        cachedLiveNews = { ts: Date.now(), items: top, updatedAt };
      }
      return { items: cachedLiveNews.items, updatedAt: cachedLiveNews.updatedAt };
    })().finally(() => {
      liveNewsInFlight = null;
    });
    return liveNewsInFlight;
  }

  const BLOG_FALLBACK_COVERS = {
    agents: '/assets/blog/ai-agents.webp',
    debug: '/assets/blog/debugging-context.webp',
    prompts: '/assets/blog/ai-prompts.webp',
    web: '/assets/blog/web-coding.webp',
    tools: '/assets/blog/ai-tools.webp',
    vibe: '/assets/blog/vibe-coding.webp',
  } as const;

  function pickFallbackBlogCover(title: string, category: string): string {
    const hay = `${title} ${category}`.toLowerCase();
    if (/\b(agent|agentic|mcp|multi-agent|autonomous)\b/.test(hay)) return BLOG_FALLBACK_COVERS.agents;
    if (/\b(debug|bug|context|memory|security|audit|reverse|terminal)\b/.test(hay)) return BLOG_FALLBACK_COVERS.debug;
    if (/\b(prompt|prompting|llm|model|parameter|guide|paper)\b/.test(hay)) return BLOG_FALLBACK_COVERS.prompts;
    if (/\b(game|games|gaming|gamedev|webgl|three\.js|phaser|unity|godot|rpg|arcade|web|react|tailwind|css|html|frontend|typescript|javascript)\b/.test(hay)) {
      return BLOG_FALLBACK_COVERS.web;
    }
    if (/\b(cursor|claude|gemini|chatgpt|codex|copilot|lovable|bolt|v0|windsurf|replit|tool|ide|office|pixel|meta|nvidia)\b/.test(hay)) {
      return BLOG_FALLBACK_COVERS.tools;
    }
    return BLOG_FALLBACK_COVERS.vibe;
  }

  function msUntilNextNineAm(timeZone: string): number {
    const now = new Date();
    try {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone,
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).formatToParts(now);
      const getNum = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
      const hour = getNum('hour') % 24;
      const minute = getNum('minute');
      const second = getNum('second');
      const secondsNow = hour * 3600 + minute * 60 + second;
      const targetSeconds = 9 * 3600;
      const deltaSeconds =
        secondsNow < targetSeconds
          ? targetSeconds - secondsNow
          : 24 * 3600 - secondsNow + targetSeconds;
      return Math.max(60_000, deltaSeconds * 1000);
    } catch {
      const next = new Date(now);
      next.setHours(9, 0, 0, 0);
      if (next.getTime() <= now.getTime()) {
        next.setDate(next.getDate() + 1);
      }
      return Math.max(60_000, next.getTime() - now.getTime());
    }
  }

  function scheduleDailyMorningNewsRefresh(): void {
    const tz = process.env.BLOG_REFRESH_TZ || 'Asia/Kolkata';
    const delay = msUntilNextNineAm(tz);
    const timer = setTimeout(() => {
      void refreshLiveNews().finally(() => {
        scheduleDailyMorningNewsRefresh();
      });
    }, delay);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  }

  // Warm the live blog news cache in the background on server startup and schedule daily 9:00 AM refreshes
  void refreshLiveNews();
  scheduleDailyMorningNewsRefresh();

  app.get('/api/blog/news', async (req: Request, res: Response) => {
    const forceRefresh = req.query.refresh === '1';
    const isFresh = cachedLiveNews && Date.now() - cachedLiveNews.ts < LIVE_NEWS_TTL_MS;

    if (!forceRefresh && cachedLiveNews) {
      if (!isFresh) {
        // Stale-while-revalidate: respond immediately and refresh in background
        void refreshLiveNews();
      }
      res.setHeader('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600');
      res.json({
        items: cachedLiveNews.items,
        updatedAt: cachedLiveNews.updatedAt,
        source: cachedLiveNews.items.length > 0 ? 'live' : 'unavailable',
      });
      return;
    }

    const result = await refreshLiveNews();
    res.setHeader('Cache-Control', 'public, max-age=1800, stale-while-revalidate=3600');
    res.json({
      items: result.items,
      updatedAt: result.updatedAt,
      source: result.items.length > 0 ? 'live' : 'unavailable',
    });
  });

  // SSRF-safe full article reader for allowlisted live news items ONLY (lookup by slug from cachedLiveNews)
  interface CachedFullArticle {
    ts: number;
    content: string;
    readingTimeMinutes: number;
    externalUrl: string;
    sourceName: string;
    fullLoaded: boolean;
  }
  const fullArticleCache = new Map<string, CachedFullArticle>();
  const fullArticleInFlight = new Map<string, Promise<CachedFullArticle | null>>();
  const FULL_ARTICLE_TTL_MS = 60 * 60 * 1000;

  const isDisallowedHost = (hostname: string): boolean => {
    const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      h === 'localhost' ||
      h === '0.0.0.0' ||
      h.endsWith('.local') ||
      h.endsWith('.internal') ||
      h === '::1' ||
      h.startsWith('fe80:') ||
      h.startsWith('fc') ||
      h.startsWith('fd')
    ) {
      return true;
    }
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
      const a = Number(ipv4[1]);
      const b = Number(ipv4[2]);
      if (a === 10 || a === 127 || a === 0) return true;
      if (a === 169 && b === 254) return true;
      if (a === 192 && b === 168) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
    }
    return false;
  };

  const BOILERPLATE_RE =
    /\b(cookie|subscribe|newsletter|sign up for|all rights reserved|terms of service|privacy policy|advertis|sponsored content|follow us on|join our|read more on|related topics|share this story|got a tip|comments are closed|log in to comment|most popular|trending now|copyright \d{4}|©\s*\d{4}|by continuing to use|we may earn a commission|affiliate link)\b/i;

  const extractReadableMarkdown = (rawHtml: string): string => {
    const cleaned = rawHtml
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(script|style|noscript|svg|nav|header|footer|aside|form|iframe|button|select|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');

    const pickBestSection = (html: string): string => {
      const candidates: string[] = [];
      const articleMatches = html.match(/<article\b[^>]*>[\s\S]*?<\/article>/gi) ?? [];
      candidates.push(...articleMatches);
      const mainMatches = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/gi) ?? [];
      candidates.push(...mainMatches);
      const entryMatches =
        html.match(/<div\b[^>]*class=["'][^"']*(?:entry-content|article-content|article-body|post-content|story-body)[^"']*["'][^>]*>[\s\S]*?<\/div>/gi) ?? [];
      candidates.push(...entryMatches);

      let best = html;
      let bestScore = 0;
      for (const cand of candidates) {
        const pCount = (cand.match(/<p\b[^>]*>/gi) ?? []).length;
        if (pCount > bestScore && pCount >= 3) {
          best = cand;
          bestScore = pCount;
        }
      }
      return best;
    };

    const scope = pickBestSection(cleaned);
    const blockPattern = /<(h2|h3|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    const seen = new Set<string>();
    const out: string[] = [];
    let totalChars = 0;
    let m: RegExpExecArray | null;

    while ((m = blockPattern.exec(scope)) !== null) {
      const tag = m[1].toLowerCase();
      const text = stripXmlTags(m[2])
        .replace(/Article URL:\s*\S+/gi, '')
        .replace(/Comments URL:\s*\S+/gi, '')
        .replace(/Points:\s*\d+/gi, '')
        .replace(/#\s*Comments:\s*\d+/gi, '')
        .trim();

      if (!text) continue;
      if (tag === 'h2' || tag === 'h3') {
        if (text.length < 4 || text.length > 140) continue;
        if (/^(more from|related|trending|topics|tags|comments|share|newsletter|latest)\b/i.test(text)) continue;
      } else if (tag === 'p' || tag === 'blockquote') {
        if (text.length < 40) continue;
        if (BOILERPLATE_RE.test(text) && text.length < 220) continue;
      } else if (tag === 'li') {
        if (text.length < 25 || text.length > 350) continue;
        if (BOILERPLATE_RE.test(text)) continue;
      }

      const normKey = text.toLowerCase().slice(0, 90);
      if (seen.has(normKey)) continue;
      seen.add(normKey);

      const line =
        tag === 'h2'
          ? `## ${text}`
          : tag === 'h3'
            ? `### ${text}`
            : tag === 'blockquote'
              ? `> ${text}`
              : tag === 'li'
                ? `- ${text}`
                : text;

      out.push(line);
      totalChars += line.length;
      if (out.length >= 85 || totalChars >= 32000) break;
    }

    return out.join('\n\n');
  };

  async function fetchFullArticleForItem(item: CachedLiveNewsItem): Promise<CachedFullArticle> {
    const fallback: CachedFullArticle = {
      ts: Date.now(),
      content: item.content,
      readingTimeMinutes: item.readingTimeMinutes,
      externalUrl: item.externalUrl,
      sourceName: item.sourceName,
      fullLoaded: false,
    };

    try {
      const parsed = new URL(item.externalUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return fallback;
      if (isDisallowedHost(parsed.hostname)) return fallback;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      let resp: globalThis.Response;
      try {
        resp = await fetch(parsed.toString(), {
          signal: controller.signal,
          redirect: 'follow',
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; VibeZodeReader/1.0; +https://vibezode.com)',
            Accept: 'text/html,application/xhtml+xml',
          },
        });
      } finally {
        clearTimeout(timer);
      }
      if (!resp.ok) return fallback;
      if (resp.url) {
        const finalUrl = new URL(resp.url);
        if (isDisallowedHost(finalUrl.hostname)) return fallback;
      }
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('text/html') && !ct.includes('application/xhtml')) return fallback;

      const html = await resp.text();
      if (html.length > 1_800_000) return fallback;

      const extracted = extractReadableMarkdown(html);
      if (extracted.length < 300) return fallback;

      const words = extracted.trim().split(/\s+/).filter(Boolean).length;
      const readingTimeMinutes = Math.max(2, Math.min(20, Math.ceil(words / 210)));
      return {
        ts: Date.now(),
        content: extracted,
        readingTimeMinutes,
        externalUrl: item.externalUrl,
        sourceName: item.sourceName,
        fullLoaded: true,
      };
    } catch {
      return fallback;
    }
  }

  app.get('/api/blog/article', async (req: Request, res: Response) => {
    const slug = typeof req.query.slug === 'string' ? req.query.slug.trim().toLowerCase() : '';
    if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
      res.status(400).json({ error: 'Invalid article slug' });
      return;
    }

    const cached = fullArticleCache.get(slug);
    if (cached && Date.now() - cached.ts < FULL_ARTICLE_TTL_MS) {
      res.setHeader('Cache-Control', 'public, max-age=1800');
      res.json({
        content: cached.content,
        readingTimeMinutes: cached.readingTimeMinutes,
        externalUrl: cached.externalUrl,
        sourceName: cached.sourceName,
        fullLoaded: cached.fullLoaded,
      });
      return;
    }

    if (!cachedLiveNews || cachedLiveNews.items.length === 0) {
      await refreshLiveNews();
    }
    const item = cachedLiveNews?.items.find((x) => x.slug.toLowerCase() === slug);
    if (!item) {
      res.status(404).json({ error: 'Article not found in live feed' });
      return;
    }

    let pending = fullArticleInFlight.get(slug);
    if (!pending) {
      pending = fetchFullArticleForItem(item)
        .then((article) => {
          fullArticleCache.set(slug, article);
          return article;
        })
        .finally(() => {
          fullArticleInFlight.delete(slug);
        });
      fullArticleInFlight.set(slug, pending);
    }

    const article = await pending;
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.json({
      content: article?.content ?? item.content,
      readingTimeMinutes: article?.readingTimeMinutes ?? item.readingTimeMinutes,
      externalUrl: item.externalUrl,
      sourceName: item.sourceName,
      fullLoaded: Boolean(article?.fullLoaded),
    });
  });

  // Genuine /robots.txt (works identically in dev & production)
  app.get('/robots.txt', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`
    );
  });

  // Dynamic XML Sitemap covering homepage, hubs, categories, games, apps, prompts, and published blog articles
  app.get('/sitemap.xml', async (_req: Request, res: Response) => {
    const blogPosts = await fetchPublishedBlogForSeo();
    const today = new Date().toISOString().slice(0, 10);
    const urls: Array<{ loc: string; lastmod?: string; changefreq?: string; priority?: string }> = [
      { loc: `${SITE_ORIGIN}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${SITE_ORIGIN}/showcase`, lastmod: today, changefreq: 'daily', priority: '0.9' },
      { loc: `${SITE_ORIGIN}/leaderboard`, lastmod: today, changefreq: 'daily', priority: '0.8' },
      { loc: `${SITE_ORIGIN}/blog`, lastmod: today, changefreq: 'daily', priority: '0.8' },
    ];
    for (const [slug] of seoGenres) {
      urls.push({ loc: `${SITE_ORIGIN}/category/${escapeXml(slug)}`, changefreq: 'weekly', priority: '0.7' });
    }
    for (const item of seoCatalog) {
      const prefix = item.category === 'Game' ? '/games/' : '/apps/';
      urls.push({
        loc: `${SITE_ORIGIN}${prefix}${escapeXml(item.slug)}`,
        ...(item.lastmod ? { lastmod: item.lastmod } : {}),
        changefreq: 'weekly',
        priority: '0.6',
      });
    }
    for (const post of blogPosts) {
      urls.push({
        loc: `${SITE_ORIGIN}/blog/${escapeXml(post.slug)}`,
        lastmod: (post.updatedAt || post.publishedAt || today).slice(0, 10),
        changefreq: 'monthly',
        priority: '0.7',
      });
    }
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
      `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
      urls
        .map(
          (u) =>
            `  <url><loc>${u.loc}</loc>${u.lastmod ? `<lastmod>${escapeXml(u.lastmod)}</lastmod>` : ''}${u.changefreq ? `<changefreq>${u.changefreq}</changefreq>` : ''}${u.priority ? `<priority>${u.priority}</priority>` : ''}</url>`
        )
        .join('\n') +
      `\n</urlset>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=1800');
    res.send(xml);
  });

  // Helper to inject unique SSR meta tags, accurate JSON-LD & semantic <noscript> content for crawlers
  const injectSeoIntoHtml = async (html: string, pathname: string): Promise<string> => {
    const clean = pathname.split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
    let title = DEFAULT_TITLE;
    let desc = DEFAULT_DESC;
    let canonicalPath = '/';
    let ogType = 'website';
    let ogImage: string | undefined;
    let noscriptHtml =
      `<h1>VibeZode – Play Free Browser Games &amp; Discover AI Prompts</h1>` +
      `<p>${escapeAttr(DEFAULT_DESC)}</p>` +
      `<nav><a href="/showcase">Showcase</a> | <a href="/leaderboard">Leaderboard</a> | <a href="/blog">Blog</a> | <a href="/category/marvel">Marvel Games</a> | <a href="/category/indian-games">Indian Games</a></nav>`;
    let jsonLd: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization', name: SITE_NAME, url: SITE_ORIGIN, logo: `${SITE_ORIGIN}/assets/aistudio/vibezode-logo-light.webp` },
        { '@type': 'WebSite', name: SITE_NAME, url: SITE_ORIGIN, description: DEFAULT_DESC },
      ],
    };

    const gameMatch = clean.match(/^\/games?\/([^/]+)$/i);
    const appMatch = clean.match(/^\/apps?\/([^/]+)$/i);
    const promptMatch = clean.match(/^\/prompts?\/([^/]+)$/i);
    const catMatch = clean.match(/^\/categor(?:y|ies)\/([^/]+)$/i);
    const blogPostMatch = clean.match(/^\/blog\/([^/]+)$/i);

    if (clean === '/showcase') {
      title = `Showcase – Discover AI-Built Games, Apps & Tools | ${SITE_NAME}`;
      desc = 'Browse curated games, apps, and dashboards built with AI prompts on the VibeZode Showcase marketplace.';
      canonicalPath = '/showcase';
      noscriptHtml = `<h1>VibeZode Showcase</h1><p>${escapeAttr(desc)}</p><a href="/">Home</a>`;
    } else if (clean === '/leaderboard') {
      title = `Leaderboard – Top Free Browser Games & AI Apps | ${SITE_NAME}`;
      desc = 'See the most-played free browser games and AI-built apps ranked on the VibeZode Leaderboard.';
      canonicalPath = '/leaderboard';
      noscriptHtml = `<h1>VibeZode Leaderboard</h1><p>${escapeAttr(desc)}</p><a href="/">Home</a>`;
    } else if (clean === '/blog') {
      title = `Blog – Gaming, AI Games & Vibe Coding | ${SITE_NAME}`;
      desc = 'Explore tutorials, AI game guides, vibe coding stories, trending browser games and creative prompts on the VibeZode blog.';
      canonicalPath = '/blog';
      const posts = await fetchPublishedBlogForSeo();
      noscriptHtml =
        `<h1>VibeZode Blog</h1><p>${escapeAttr(desc)}</p>` +
        (posts.length
          ? `<ul>${posts.slice(0, 20).map((p) => `<li><a href="/blog/${escapeAttr(p.slug)}">${escapeAttr(p.title)}</a> — ${escapeAttr(p.excerpt)}</li>`).join('')}</ul>`
          : `<p>No articles published yet.</p>`);
    } else if (blogPostMatch) {
      const slug = decodeURIComponent(blogPostMatch[1]).toLowerCase();
      const posts = await fetchPublishedBlogForSeo();
      const post = posts.find((p) => p.slug === slug);
      if (post) {
        title = post.seoTitle || `${post.title} | ${SITE_NAME}`;
        desc = post.metaDescription || post.excerpt;
        canonicalPath = `/blog/${post.slug}`;
        ogType = 'article';
        ogImage = post.coverImageUrl;
        noscriptHtml =
          `<article><h1>${escapeAttr(post.title)}</h1><p>${escapeAttr(post.excerpt)}</p>` +
          `<p>By ${escapeAttr(post.authorName)}</p>` +
          `<div>${escapeAttr(post.content.slice(0, 2500))}</div></article>`;
        jsonLd = {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Article',
              headline: post.title,
              description: desc,
              author: { '@type': 'Person', name: post.authorName },
              publisher: { '@type': 'Organization', name: SITE_NAME },
              mainEntityOfPage: `${SITE_ORIGIN}${canonicalPath}`,
              ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
              ...(post.updatedAt ? { dateModified: post.updatedAt } : {}),
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
                { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
                { '@type': 'ListItem', position: 3, name: post.title, item: `${SITE_ORIGIN}${canonicalPath}` },
              ],
            },
          ],
        };
      }
    } else if (gameMatch || appMatch || promptMatch) {
      const slug = decodeURIComponent((gameMatch || appMatch || promptMatch)![1]).toLowerCase();
      const entry =
        (gameMatch ? seoByGameSlug.get(slug) : undefined) ??
        (appMatch ? seoByAppSlug.get(slug) : undefined) ??
        seoByGameSlug.get(slug) ??
        seoByAppSlug.get(slug);
      if (entry) {
        const isGame = entry.category === 'Game';
        title = `${entry.title} – Play Free ${isGame ? 'Browser Game' : entry.category} | ${SITE_NAME}`;
        desc = entry.description;
        canonicalPath = `${isGame ? '/games/' : '/apps/'}${entry.slug}`;
        ogImage = entry.imageUrl;
        noscriptHtml =
          `<article><h1>${escapeAttr(entry.title)}</h1><p>${escapeAttr(entry.description)}</p>` +
          `<p>Category: ${escapeAttr(entry.genre)} · By ${escapeAttr(entry.author)}</p>` +
          `<a href="/">Explore more on VibeZode</a></article>`;
        jsonLd = {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': isGame ? 'VideoGame' : 'SoftwareApplication',
              name: entry.title,
              url: `${SITE_ORIGIN}${canonicalPath}`,
              description: entry.description,
              ...(isGame ? { genre: entry.genre, gamePlatform: 'Web Browser' } : {}),
              applicationCategory: isGame ? 'Game' : 'WebApplication',
              operatingSystem: 'Any',
              ...(entry.imageUrl ? { image: entry.imageUrl } : {}),
              author: { '@type': 'Person', name: entry.author },
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
            },
            {
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
                { '@type': 'ListItem', position: 2, name: entry.genre, item: `${SITE_ORIGIN}/category/${slugifyServer(entry.genre)}` },
                { '@type': 'ListItem', position: 3, name: entry.title, item: `${SITE_ORIGIN}${canonicalPath}` },
              ],
            },
          ],
        };
      }
    } else if (catMatch) {
      const slug = decodeURIComponent(catMatch[1]).toLowerCase();
      const cat = seoGenres.get(slug);
      if (cat) {
        title = `${cat.label} Games – Play Free Online | ${SITE_NAME}`;
        desc = `Play free ${cat.label.toLowerCase()} browser games and explore full AI build prompts on ${SITE_NAME}.`;
        canonicalPath = `/category/${slug}`;
        noscriptHtml = `<h1>${escapeAttr(cat.label)} Games</h1><p>${escapeAttr(desc)}</p><a href="/">All Games</a>`;
      }
    }

    const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;
    let out = html
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeAttr(title)}</title>`)
      .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escapeAttr(desc)}" />`)
      .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`)
      .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escapeAttr(title)}" />`)
      .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escapeAttr(desc)}" />`)
      .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${ogType}" />`)
      .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`)
      .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escapeAttr(title)}" />`)
      .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escapeAttr(desc)}" />`)
      .replace(
        /<script id="vz-dynamic-jsonld" type="application\/ld\+json">[\s\S]*?<\/script>/i,
        `<script id="vz-dynamic-jsonld" type="application/ld+json">${JSON.stringify(jsonLd)}</script>`
      );

    if (ogImage && /^https?:\/\//i.test(ogImage)) {
      out = out.replace(
        '</head>',
        `<meta property="og:image" content="${escapeAttr(ogImage)}" /><meta name="twitter:image" content="${escapeAttr(ogImage)}" /></head>`
      );
    }

    out = out.replace(
      '<div id="root"></div>',
      `<div id="root"></div><noscript><main style="max-width:760px;margin:0 auto;padding:24px;font-family:sans-serif">${noscriptHtml}</main></noscript>`
    );
    return out;
  };

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        index: false,
        setHeaders(res, filePath) {
          const norm = filePath.replace(/\\/g, '/');
          if (norm.includes('/assets/') && !norm.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else if (/\.(webp|avif|png|jpg|jpeg|svg|ico|woff2)$/i.test(norm)) {
            res.setHeader('Cache-Control', 'public, max-age=604800');
          } else if (norm.endsWith('.html')) {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          }
        },
      })
    );
    const indexHtmlPath = path.join(distDir, 'index.html');
    const cachedIndexHtml = fs.existsSync(indexHtmlPath)
      ? fs.readFileSync(indexHtmlPath, 'utf8')
      : '';
    app.get(/^(?!\/api\/).*/, async (req: Request, res: Response) => {
      try {
        const base = cachedIndexHtml || fs.readFileSync(indexHtmlPath, 'utf8');
        const html = await injectSeoIntoHtml(base, req.path || '/');
        res.setHeader('Content-Type', 'text/html; charset=utf-8');
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        res.send(html);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vibezode server listening on http://localhost:${PORT}`);
  });
}

void startServer();
