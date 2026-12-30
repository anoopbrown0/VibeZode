import { useEffect, useState } from 'react';

const CACHE_STORAGE_KEY = 'vibezode_img_focus_v2';
const MAX_CACHE_ENTRIES = 600;
const MAX_CONCURRENT_PROBES = 4;

const focusCache = new Map<string, string>();
let storageLoaded = false;

function loadCacheFromStorage() {
  if (storageLoaded || typeof window === 'undefined') return;
  storageLoaded = true;
  try {
    const raw = window.sessionStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, string>;
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.includes('%')) {
        focusCache.set(k, v);
      }
    }
  } catch {
    // ignore storage errors
  }
}

let saveTimer: number | null = null;
function schedulePersistCache() {
  if (typeof window === 'undefined' || saveTimer !== null) return;
  saveTimer = window.setTimeout(() => {
    saveTimer = null;
    try {
      const entries = Array.from(focusCache.entries()).slice(-MAX_CACHE_ENTRIES);
      window.sessionStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch {
      // ignore quota/storage errors
    }
  }, 500);
}

interface ProbeTask {
  url: string;
  resolve: (position: string) => void;
}

const pendingMap = new Map<string, Promise<string>>();
const probeQueue: ProbeTask[] = [];
let activeProbes = 0;

function computeWeightedObjectPosition(img: HTMLImageElement): string {
  // Portrait screenshots (e.g. mobile/app previews) keep their top hero, name, and logo visible.
  if (img.naturalWidth > 0 && img.naturalHeight > img.naturalWidth * 1.05) {
    return '50% 0%';
  }

  const sampleW = 48;
  const sampleH = 27;
  const canvas = document.createElement('canvas');
  canvas.width = sampleW;
  canvas.height = sampleH;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '50% 50%';

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

  // Estimate dominant border/background color from outer frame pixels
  let bgR = 0;
  let bgG = 0;
  let bgB = 0;
  let bgCount = 0;
  for (let x = 0; x < sampleW; x++) {
    for (const y of [0, sampleH - 1]) {
      const i = (y * sampleW + x) * 4;
      bgR += data[i];
      bgG += data[i + 1];
      bgB += data[i + 2];
      bgCount++;
    }
  }
  for (let y = 1; y < sampleH - 1; y++) {
    for (const x of [0, sampleW - 1]) {
      const i = (y * sampleW + x) * 4;
      bgR += data[i];
      bgG += data[i + 1];
      bgB += data[i + 2];
      bgCount++;
    }
  }
  if (bgCount > 0) {
    bgR /= bgCount;
    bgG /= bgCount;
    bgB /= bgCount;
  }

  let totalWeight = 0;
  let sumX = 0;
  let sumY = 0;
  let leftWeight = 0;
  let centerWeight = 0;
  let rightWeight = 0;
  let topWeight = 0;
  let bottomWeight = 0;

  const luma = (idx: number) => 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];

  for (let y = 1; y < sampleH - 1; y++) {
    for (let x = 1; x < sampleW - 1; x++) {
      const i = (y * sampleW + x) * 4;
      // Edge strength (detects text, logos, UI widgets, characters)
      const dx = Math.abs(luma(i + 4) - luma(i - 4));
      const dy = Math.abs(luma(i + sampleW * 4) - luma(i - sampleW * 4));
      const edge = dx + dy;

      // Color contrast vs border/background
      const dr = data[i] - bgR;
      const dg = data[i + 1] - bgG;
      const db = data[i + 2] - bgB;
      const bgDist = Math.sqrt(dr * dr + dg * dg + db * db) * 0.45;

      // Emphasis threshold keeps solid backgrounds from pulling the centroid
      const w = edge + bgDist > 26 ? edge * 1.35 + bgDist : 0;
      if (w <= 0) continue;

      const nx = x / (sampleW - 1);
      const ny = y / (sampleH - 1);

      totalWeight += w;
      sumX += w * nx;
      sumY += w * ny;

      if (nx < 0.36) leftWeight += w;
      else if (nx > 0.64) rightWeight += w;
      else centerWeight += w;

      if (ny < 0.4) topWeight += w;
      else if (ny > 0.6) bottomWeight += w;
    }
  }

  if (totalWeight <= 0) return '50% 50%';

  const cx = sumX / totalWeight;
  const cy = sumY / totalWeight;

  // Horizontal focus: if content is pushed left, anchor left; if pushed right, anchor right.
  let posX = 50;
  if (cx < 0.42 || (leftWeight > rightWeight * 1.32 && leftWeight > centerWeight * 0.9)) {
    posX = 0;
  } else if (cx > 0.58 || (rightWeight > leftWeight * 1.32 && rightWeight > centerWeight * 0.9)) {
    posX = 100;
  } else if (cx < 0.465 || leftWeight > rightWeight * 1.18) {
    posX = 20;
  } else if (cx > 0.535 || rightWeight > leftWeight * 1.18) {
    posX = 80;
  }

  // Vertical focus: keep top headers/UI visible for top-heavy scenes, bottom if bottom-heavy.
  let posY = 50;
  if (cy < 0.42 || topWeight > bottomWeight * 1.45) {
    posY = 0;
  } else if (cy > 0.62 && bottomWeight > topWeight * 1.3) {
    posY = 100;
  } else if (cy < 0.47) {
    posY = 22;
  } else if (cy > 0.56) {
    posY = 75;
  }

  return `${posX}% ${posY}%`;
}

function runNextProbe() {
  while (activeProbes < MAX_CONCURRENT_PROBES && probeQueue.length > 0) {
    const task = probeQueue.shift()!;
    activeProbes++;

    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.referrerPolicy = 'no-referrer';

    let settled = false;
    const finish = (pos: string) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      focusCache.set(task.url, pos);
      schedulePersistCache();
      activeProbes = Math.max(0, activeProbes - 1);
      task.resolve(pos);
      runNextProbe();
    };

    const timeoutId = window.setTimeout(() => finish('50% 50%'), 4500);

    probe.onload = () => {
      try {
        const pos = computeWeightedObjectPosition(probe);
        finish(pos);
      } catch {
        // Host does not expose canvas-readable CORS headers; fall back silently
        finish('50% 50%');
      }
    };
    probe.onerror = () => finish('50% 50%');
    probe.src = task.url;
  }
}

export function getCachedImageFocus(url?: string): string | undefined {
  if (!url) return undefined;
  loadCacheFromStorage();
  return focusCache.get(url);
}

export function analyzeImageFocus(url: string): Promise<string> {
  if (typeof window === 'undefined' || !url || url.startsWith('data:')) {
    return Promise.resolve('50% 50%');
  }
  loadCacheFromStorage();
  const cached = focusCache.get(url);
  if (cached) return Promise.resolve(cached);

  const inFlight = pendingMap.get(url);
  if (inFlight) return inFlight;

  const promise = new Promise<string>((resolve) => {
    probeQueue.push({
      url,
      resolve: (pos) => {
        pendingMap.delete(url);
        resolve(pos);
      },
    });
    runNextProbe();
  });

  pendingMap.set(url, promise);
  return promise;
}

/**
 * Computes a smart CSS `object-position` for each card image so left-weighted
 * screenshots stay anchored to the left and right-weighted ones to the right.
 * Uses a separate CORS-safe offscreen probe so the visible <img> never breaks.
 */
export function useSmartObjectPosition(url?: string): string {
  const [position, setPosition] = useState<string>(() => getCachedImageFocus(url) ?? '50% 50%');

  useEffect(() => {
    if (!url) {
      setPosition('50% 50%');
      return;
    }
    const cached = getCachedImageFocus(url);
    if (cached) {
      setPosition(cached);
      return;
    }
    let active = true;
    setPosition('50% 50%');
    void analyzeImageFocus(url).then((pos) => {
      if (active) setPosition(pos);
    });
    return () => {
      active = false;
    };
  }, [url]);

  return position;
}
