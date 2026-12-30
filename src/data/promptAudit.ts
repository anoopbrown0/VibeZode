export type PromptSource = 'creator' | 'ai-enhanced' | 'ai-generated';

export interface AuditedPromptInput {
  id: string;
  title: string;
  category: 'Game' | 'App' | 'Dashboard';
  genre?: string;
  model?: string;
  author: string;
  description: string;
  prompt: string;
  styles?: string[];
  tags?: string[];
  multiplayer?: boolean;
  highGraphics?: boolean;
  websiteUrl?: string;
}

export interface AuditedPromptResult {
  prompt: string;
  promptWords: number;
  originalPrompt?: string;
  promptSource: PromptSource;
}

export const MIN_PROMPT_WORDS = 50;

export function countWords(text: string): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

const GENERIC_PROMPT_PATTERN =
  /^(play|build|create|make)\s+(a|an)\s+[a-z\s]{2,32}(game|app|website|site|tool)(\s+in\s+(your|the)\s+browser)?\.?$/i;

function getHostLabel(websiteUrl?: string): string {
  if (!websiteUrl) return 'a modern web browser';
  try {
    return new URL(websiteUrl).hostname.replace(/^www\./, '');
  } catch {
    return 'a modern web browser';
  }
}

function cleanDescriptionForPrompt(description: string): string {
  const cleaned = (description || '')
    .replace(/\s+/g, ' ')
    .replace(/\.{3,}$/, '')
    .trim();
  if (!cleaned) return '';
  // Remove trailing "Built with ..." marketing fragments when incomplete
  const noTrailingFragment = cleaned.replace(/\s+Built with\s+[^.]{0,50}$/i, '').trim();
  return noTrailingFragment.endsWith('.') ? noTrailingFragment : `${noTrailingFragment}.`;
}

function normalizePromptText(raw: string): string {
  return (raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Audits an entry's existing prompt.
 * - Complete prompts with >= 50 specific words are preserved verbatim (including line breaks) as `creator`.
 * - Short or generic prompts are preserved separately in `originalPrompt` and paired with
 *   a detailed, project-specific build prompt grounded in item metadata.
 */
export function auditProjectPrompt(item: AuditedPromptInput): AuditedPromptResult {
  const rawPrompt = normalizePromptText(item.prompt || '');
  const rawWords = countWords(rawPrompt);
  const isGeneric = GENERIC_PROMPT_PATTERN.test(rawPrompt);

  if (rawWords >= MIN_PROMPT_WORDS && !isGeneric) {
    return {
      prompt: rawPrompt,
      promptWords: rawWords,
      promptSource: 'creator',
    };
  }

  const genreLabel = (item.genre || item.category || 'Interactive').trim();
  const host = getHostLabel(item.websiteUrl);
  const descSentence = cleanDescriptionForPrompt(item.description);
  const styleList = (item.styles || []).filter(Boolean).slice(0, 3);
  const tagList = (item.tags || []).filter(Boolean).slice(0, 3);
  const descriptorList = [...styleList, ...tagList].filter(
    (v, idx, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx
  );

  const isGame = item.category === 'Game';
  const isDashboard = item.category === 'Dashboard';
  const is3D = Boolean(item.highGraphics || /\b(3d|three\.js|webgl|fps|first-person|third-person)\b/i.test(`${item.title} ${genreLabel} ${descSentence} ${rawPrompt}`));

  const conceptLine = [
    rawPrompt && !isGeneric ? (rawPrompt.endsWith('.') ? rawPrompt : `${rawPrompt}.`) : '',
    descSentence,
  ]
    .filter(Boolean)
    .join(' ');

  const enhanced = isGame
    ? [
        `Build "${item.title}" — a complete, fully playable ${is3D ? '3D' : '2D'} ${genreLabel.toLowerCase()} browser game built with ${is3D ? 'Three.js (loaded via CDN) and vanilla JavaScript' : 'HTML5 Canvas 2D and vanilla JavaScript'} in a single self-contained index.html file.`,
        '',
        'GAME CONCEPT & SETTING:',
        conceptLine || `Create an engaging browser-playable ${genreLabel.toLowerCase()} game titled "${item.title}" with immediate playability and clear progression.`,
        '',
        'CORE GAMEPLAY LOOP & MECHANICS:',
        item.multiplayer
          ? '- Provide responsive core mechanics supporting both instant solo play against smart AI bots and structured local/online multiplayer rematch flow.'
          : '- Implement tight, responsive controls, escalating challenge pacing, scoring/progression feedback, and clear win/loss states.',
        '- Include accurate collision detection, fair difficulty curves, juicy impact/pickup feedback (particles, micro screen shake), and an instant zero-reload restart loop.',
        '',
        'CONTROLS (DESKTOP & MOBILE):',
        '- Keyboard & mouse controls (WASD/Arrows + primary/secondary actions + Esc/P pause) plus an automatic on-screen touch overlay on mobile devices.',
        '',
        'VISUALS, AUDIO & POLISH:',
        descriptorList.length > 0
          ? `- Craft cohesive procedural visuals shaped around ${descriptorList.join(', ')} styling with strong figure-ground contrast and zero external broken assets.`
          : '- Craft crisp procedural visuals with strong figure-ground contrast, smooth animations, atmospheric background lighting, and zero external broken assets.',
        '- Synthesize Web Audio API sound effects (unlocked on first interaction) with a Mute toggle, full Start/Pause/Game Over screens, personal best saved in localStorage, and a fixed-timestep 60 FPS loop (dt clamped <= 0.05s).',
        '',
        'IMPLEMENTATION OUTPUT:',
        'Output the complete runnable index.html code in one block with no placeholders or TODOs so it runs immediately on open.',
      ].join('\n')
    : [
        `Build "${item.title}" — a complete, production-ready ${genreLabel.toLowerCase()} ${isDashboard ? 'dashboard & data web app' : 'web application'} built with React, TypeScript, and Tailwind CSS.`,
        '',
        'PRODUCT CONCEPT & PURPOSE:',
        conceptLine || `Deliver a focused ${genreLabel.toLowerCase()} ${item.category.toLowerCase()} inspired by ${host}.`,
        '',
        'CORE FEATURES & INTERACTIVE FLOWS:',
        '- Complete responsive layout with clear navigation, working search/filters, structured interactive views, detail drawers/modals, and realistic domain state persisted in localStorage.',
        '- Ensure accessible focus states, inline form validation, clear empty states, and smooth interactive transitions across mobile and desktop viewports.',
        '',
        'VISUAL DESIGN:',
        descriptorList.length > 0
          ? `- Follow a cohesive visual direction grounded in ${descriptorList.join(', ')} aesthetics with balanced contrast and crisp typography.`
          : '- Use crisp typography, refined 1px borders, strong text contrast, and balanced spacing across light and dark contexts.',
        '',
        'IMPLEMENTATION OUTPUT:',
        'Output complete runnable React + TypeScript + Tailwind code with all controls wired and zero TODOs.',
      ].join('\n');

  return {
    prompt: enhanced,
    promptWords: countWords(enhanced),
    ...(rawPrompt ? { originalPrompt: rawPrompt } : {}),
    promptSource: rawPrompt ? 'ai-enhanced' : 'ai-generated',
  };
}
