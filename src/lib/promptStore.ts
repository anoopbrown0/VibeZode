let promptMapPromise: Promise<Record<string, string>> | null = null;
let promptMapCache: Record<string, string> | null = null;

function ensurePromptMap(): Promise<Record<string, string>> {
  if (promptMapCache) return Promise.resolve(promptMapCache);
  if (!promptMapPromise) {
    promptMapPromise = import('../data/promptTexts.json')
      .then((mod) => {
        const map = (mod.default ?? mod) as Record<string, string>;
        promptMapCache = map;
        return map;
      })
      .catch(() => ({}));
  }
  return promptMapPromise;
}

export function getCachedPromptText(id: string): string | undefined {
  return promptMapCache ? promptMapCache[id] : undefined;
}

export async function loadPromptText(id: string, fallback = ''): Promise<string> {
  if (fallback.trim()) return fallback;
  const cached = getCachedPromptText(id);
  if (cached !== undefined) return cached;
  const map = await ensurePromptMap();
  return map[id] ?? fallback;
}

export function formatPromptWithReference(
  prompt: string,
  options: {
    title: string;
    category: string;
    websiteUrl?: string;
  }
): string {
  const cleanPrompt = prompt.trim();
  if (!cleanPrompt) return '';

  const isGame = options.category === 'Game';
  const kind = isGame ? 'game' : 'application';
  const cleanUrl = options.websiteUrl?.trim();

  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    return cleanPrompt;
  }

  // Avoid duplicating the URL if it is already embedded in the prompt
  if (cleanPrompt.includes(cleanUrl)) {
    return cleanPrompt;
  }

  return `${cleanPrompt}\n\nReference ${kind === 'game' ? 'Game' : 'App'} Link (${options.title}): ${cleanUrl}\nUse this live ${kind} as a direct reference for layout, visuals, controls, mechanics, and overall polish so the rebuilt ${kind} closely matches the exact experience.`;
}
