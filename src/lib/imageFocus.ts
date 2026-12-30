const focusCache = new Map<string, string>();

export function getCachedImageFocus(url?: string): string | undefined {
  if (!url) return undefined;
  return focusCache.get(url);
}

export function setCachedImageFocus(url: string, position: string): void {
  if (!url) return;
  focusCache.set(url, position);
}

/**
 * Zero-overhead replacement for eager offscreen CORS image probes.
 * Eliminates duplicate image network requests and canvas pixel reads on every card.
 * Portrait screenshots are detected directly inside the visible <img onLoad> handler.
 */
export function useSmartObjectPosition(url?: string): string {
  if (!url) return '50% 50%';
  return focusCache.get(url) ?? '50% 50%';
}
