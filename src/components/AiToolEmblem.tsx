import { useId } from 'react';

export interface ResolvedAiTool {
  id: string;
  name: string;
}

const AI_TOOL_MATCHERS: Array<{ pattern: RegExp; tool: ResolvedAiTool }> = [
  { pattern: /\blovable\b/i, tool: { id: 'lovable', name: 'Lovable' } },
  { pattern: /\b(?:claude|opus|sonnet|haiku)\b/i, tool: { id: 'claude', name: 'Claude' } },
  { pattern: /\b(?:gemini|google ai|ai studio)\b/i, tool: { id: 'gemini', name: 'Gemini' } },
  { pattern: /\bcursor\b/i, tool: { id: 'cursor', name: 'Cursor' } },
  { pattern: /\b(?:chatgpt|openai|codex|gpt)\b/i, tool: { id: 'chatgpt', name: 'OpenAI' } },
  { pattern: /\bbolt\b/i, tool: { id: 'bolt', name: 'Bolt' } },
  { pattern: /\bv0\b/i, tool: { id: 'v0', name: 'v0' } },
  { pattern: /\bwindsurf\b/i, tool: { id: 'windsurf', name: 'Windsurf' } },
  { pattern: /\breplit\b/i, tool: { id: 'replit', name: 'Replit' } },
  { pattern: /\bgrok\b/i, tool: { id: 'grok', name: 'Grok' } },
];

/**
 * Resolves a raw project `model` string (including multi-tool strings like
 * "Cursor, Lovable" or "Codex, GPT-6.1 Sol") into deduped official AI icon descriptors.
 */
export function resolveAiToolsFromModel(model?: string): ResolvedAiTool[] {
  if (!model) return [];
  const trimmed = model.trim();
  if (!trimmed) return [];

  const parts = trimmed
    .split(/[,/+&]|(?:\band\b)/i)
    .map((part) => part.trim())
    .filter(Boolean);

  const seen = new Set<string>();
  const resolved: ResolvedAiTool[] = [];

  for (const part of parts) {
    for (const matcher of AI_TOOL_MATCHERS) {
      if (matcher.pattern.test(part) && !seen.has(matcher.tool.id)) {
        seen.add(matcher.tool.id);
        resolved.push(matcher.tool);
        break;
      }
    }
  }

  return resolved;
}

/** Signature brand-tinted badge styles so Claude, Gemini, ChatGPT, and Cursor feel distinct. */
export function getAiToolBadgeStyle(id: string, active = false): string {
  if (active) {
    switch (id) {
      case 'claude':
        return 'bg-[#D97757] text-white border-[#F2A081] shadow-[0_6px_18px_-6px_rgba(217,119,87,0.65)]';
      case 'gemini':
        return 'bg-gradient-to-r from-[#3B82F6] via-[#8B5CF6] to-[#EC4899] text-white border-white/40 shadow-[0_6px_18px_-6px_rgba(139,92,246,0.65)]';
      case 'chatgpt':
        return 'bg-[#10A37F] text-white border-[#6EE7B7] shadow-[0_6px_18px_-6px_rgba(16,163,127,0.65)]';
      case 'cursor':
        return 'bg-[#1E293B] text-white border-[#94A3B8] shadow-[0_6px_18px_-6px_rgba(15,23,42,0.55)]';
      default:
        return 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent';
    }
  }
  switch (id) {
    case 'claude':
      return 'bg-[#FFF5F0] dark:bg-[#2A1710]/90 text-[#5C2312] dark:text-[#FFD6C4] border-[#F6C8B6] dark:border-[#D97757]/45';
    case 'gemini':
      return 'bg-[#F3F0FF] dark:bg-[#191433]/90 text-[#2E1A6B] dark:text-[#E2D9FF] border-[#D3C4FF] dark:border-[#8B5CF6]/45';
    case 'chatgpt':
      return 'bg-[#ECFDF5] dark:bg-[#09241C]/90 text-[#064E3B] dark:text-[#B9F6DE] border-[#A7F3D0] dark:border-[#10A37F]/45';
    case 'cursor':
      return 'bg-[#F1F5F9] dark:bg-[#0F172A]/95 text-[#0F172A] dark:text-[#E2E8F0] border-[#CBD5E1] dark:border-white/25';
    default:
      return 'bg-white dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0] border-[#E2E8F0] dark:border-white/15';
  }
}

/** Official vector brand marks in rich brand gradients, white, or black. */
export function ToolEmblem({
  id,
  colorMode = 'brand',
  className = 'w-[15px] h-[15px] shrink-0',
}: {
  id: string;
  colorMode?: 'brand' | 'white' | 'black';
  className?: string;
}) {
  const gradId = useId().replace(/:/g, '');
  const monoFill = colorMode === 'white' ? '#FFFFFF' : colorMode === 'black' ? '#090D16' : null;

  if (id === 'claude') {
    const claudeGradId = `claude-grad-${gradId}`;
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        {!monoFill && (
          <defs>
            <linearGradient id={claudeGradId} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5A177" />
              <stop offset="50%" stopColor="#D97757" />
              <stop offset="100%" stopColor="#B85334" />
            </linearGradient>
          </defs>
        )}
        <path
          fill={monoFill ?? `url(#${claudeGradId})`}
          d="m4.714 15.956l4.718-2.648l.079-.23l-.08-.128h-.23l-.79-.048l-2.695-.073l-2.337-.097l-2.265-.122l-.57-.121l-.535-.704l.055-.353l.48-.321l.685.06l1.518.104l2.277.157l1.651.098l2.447.255h.389l.054-.158l-.133-.097l-.103-.098l-2.356-1.596l-2.55-1.688l-1.336-.972l-.722-.491L2 6.223l-.158-1.008l.656-.722l.88.06l.224.061l.893.686l1.906 1.476l2.49 1.833l.364.304l.146-.104l.018-.072l-.164-.274l-1.354-2.446l-1.445-2.49l-.644-1.032l-.17-.619a3 3 0 0 1-.103-.729L6.287.133L6.7 0l.995.134l.42.364l.619 1.415L9.735 4.14l1.555 3.03l.455.898l.243.832l.09.255h.159V9.01l.127-1.706l.237-2.095l.23-2.695l.08-.76l.376-.91l.747-.492l.583.28l.48.685l-.067.444l-.286 1.851l-.558 2.903l-.365 1.942h.213l.243-.242l.983-1.306l1.652-2.064l.728-.82l.85-.904l.547-.431h1.032l.759 1.129l-.34 1.166l-1.063 1.347l-.88 1.142l-1.263 1.7l-.79 1.36l.074.11l.188-.02l2.853-.606l1.542-.28l1.84-.315l.832.388l.09.395l-.327.807l-1.967.486l-2.307.462l-3.436.813l-.043.03l.049.061l1.548.146l.662.036h1.62l3.018.225l.79.522l.473.638l-.08.485l-1.213.62l-1.64-.389l-3.825-.91l-1.31-.329h-.183v.11l1.093 1.068l2.003 1.81l2.508 2.33l.127.578l-.321.455l-.34-.049l-2.204-1.657l-.85-.747l-1.925-1.62h-.127v.17l.443.649l2.343 3.521l.122 1.08l-.17.353l-.607.213l-.668-.122l-1.372-1.924l-1.415-2.168l-1.141-1.943l-.14.08l-.674 7.254l-.316.37l-.728.28l-.607-.461l-.322-.747l.322-1.476l.388-1.924l.316-1.53l.285-1.9l.17-.632l-.012-.042l-.14.018l-1.432 1.967l-2.18 2.945l-1.724 1.845l-.413.164l-.716-.37l.066-.662l.401-.589l2.386-3.036l1.439-1.882l.929-1.086l-.006-.158h-.055L4.138 18.56l-1.13.146l-.485-.456l.06-.746l.231-.243l1.907-1.312Z"
        />
      </svg>
    );
  }

  if (id === 'gemini') {
    const geminiGradId = `gemini-grad-${gradId}`;
    const geminiCoreId = `gemini-core-${gradId}`;
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        {!monoFill && (
          <defs>
            <linearGradient id={geminiGradId} x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3B82F6" />
              <stop offset="48%" stopColor="#8B5CF6" />
              <stop offset="100%" stopColor="#EC4899" />
            </linearGradient>
            <radialGradient id={geminiCoreId} cx="50%" cy="50%" r="45%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
          </defs>
        )}
        <path
          fill={monoFill ?? `url(#${geminiGradId})`}
          d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"
        />
        {!monoFill && <circle cx="12" cy="12" r="4.5" fill={`url(#${geminiCoreId})`} />}
      </svg>
    );
  }

  if (id === 'chatgpt') {
    const gptGradId = `chatgpt-grad-${gradId}`;
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        {!monoFill && (
          <defs>
            <linearGradient id={gptGradId} x1="2" y1="0" x2="22" y2="24" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="50%" stopColor="#10A37F" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>
        )}
        <path
          fill={monoFill ?? `url(#${gptGradId})`}
          d="M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6 6 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z"
        />
      </svg>
    );
  }

  if (id === 'lovable') {
    const lovableGradId = `lovable-grad-${gradId}`;
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        {!monoFill && (
          <defs>
            <linearGradient id={lovableGradId} x1="4" y1="2" x2="20" y2="22" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF7A18" />
              <stop offset="35%" stopColor="#FF4F8B" />
              <stop offset="70%" stopColor="#C060E0" />
              <stop offset="100%" stopColor="#4F7EFF" />
            </linearGradient>
          </defs>
        )}
        <path
          fill={monoFill ?? `url(#${lovableGradId})`}
          d="M6.9 2.5C9.5 2.5 11.6 4.6 11.6 7.2V10.6C11.6 11.3 12.1 11.8 12.8 11.8H16.2C18.8 11.8 20.9 13.9 20.9 16.5C20.9 19.3 18.6 21.5 15.8 21.5H7.2C4.4 21.5 2.2 19.3 2.2 16.5V7.2C2.2 4.6 4.3 2.5 6.9 2.5Z"
        />
      </svg>
    );
  }

  if (id === 'bolt') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fill={monoFill ?? '#1388FF'}
          d="M13.6 1.5L4 14h6.8l-1.4 8.5L20 10h-6.8l.4-8.5Z"
        />
      </svg>
    );
  }

  if (id === 'v0') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fill={monoFill ?? 'currentColor'}
          d="M2.2 7.5H5.1L8 14.3L10.9 7.5H13.7L9.3 17.5H6.6L2.2 7.5ZM14.6 12.5C14.6 9.5 16.1 7.3 18.4 7.3C20.7 7.3 22.2 9.5 22.2 12.5C22.2 15.5 20.7 17.7 18.4 17.7C16.1 17.7 14.6 15.5 14.6 12.5ZM19.5 12.5C19.5 10.6 19.1 9.5 18.4 9.5C17.7 9.5 17.3 10.6 17.3 12.5C17.3 14.4 17.7 15.5 18.4 15.5C19.1 15.5 19.5 14.4 19.5 12.5Z"
        />
      </svg>
    );
  }

  if (id === 'windsurf') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fill={monoFill ?? '#09B6A2'}
          d="M22.2 4.8h-2.4c-1.4 0-2.5 1.1-2.5 2.5v4.3c0 .8-.7 1.4-1.5 1.3-.6-.1-1-.5-1.2-1l-1.9-4.7C12.2 5.8 10.9 4.8 9.4 4.8H8.6c-1.4 0-2.5 1.1-2.5 2.5v4.3c0 .8-.7 1.4-1.5 1.3-.6-.1-1-.5-1.2-1L2.2 9.1c-.2-.4-.7-.5-1-.2-.2.2-.3.6-.1.9l2.4 5.9c.7 1.7 2.3 2.8 4.1 2.8h.2c1.4 0 2.5-1.1 2.5-2.5v-4.3c0-.8.7-1.4 1.5-1.3.6.1 1 .5 1.2 1l1.9 4.7c.5 1.4 1.8 2.4 3.3 2.4h.8c1.4 0 2.5-1.1 2.5-2.5V7.3c0-.8.6-1.4 1.3-1.5.3 0 .5-.3.5-.6s-.5-.4-1.1-.4Z"
        />
      </svg>
    );
  }

  if (id === 'replit') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fill={monoFill ?? '#F26207'}
          d="M4.5 3.5A1.5 1.5 0 0 1 6 2h5a1.5 1.5 0 0 1 1.5 1.5V8H6A1.5 1.5 0 0 1 4.5 6.5v-3ZM12.5 8h6A1.5 1.5 0 0 1 20 9.5v5a1.5 1.5 0 0 1-1.5 1.5h-6V8ZM4.5 17.5A1.5 1.5 0 0 1 6 16h6.5v4.5A1.5 1.5 0 0 1 11 22H6a1.5 1.5 0 0 1-1.5-1.5v-3Z"
        />
      </svg>
    );
  }

  if (id === 'grok') {
    return (
      <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
        <path
          fill={monoFill ?? 'currentColor'}
          d="M9.2 15.6L16.8 6.4L19.4 4.2L15.1 10.6L17.9 14.2C18.8 15.4 18.2 17.2 16.8 17.7C14.1 18.7 11.1 18.4 8.7 16.8L5.3 19.6L4.1 18.2L7.5 15.4C5.4 12.9 5.5 9.1 7.8 6.7C10.1 4.3 13.7 4 16.4 5.8L14.9 7.6C13 6.4 10.5 6.7 9 8.4C7.5 10.1 7.6 12.7 9.2 14.4V15.6Z"
        />
      </svg>
    );
  }

  // Cursor high-contrast faceted 3D isometric cube with luminous pointer slash
  const cursorTopId = `cursor-top-${gradId}`;
  const cursorSideId = `cursor-side-${gradId}`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      {!monoFill && (
        <defs>
          <linearGradient id={cursorTopId} x1="1" y1="6" x2="23" y2="6" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#94A3B8" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id={cursorSideId} x1="12" y1="10" x2="23" y2="23" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="100%" stopColor="#0F172A" />
          </linearGradient>
        </defs>
      )}
      <path
        fill={monoFill ?? '#475569'}
        d="M12 0.25L22.9 6.55V17.45L12 23.75L1.1 17.45V6.55L12 0.25Z"
      />
      {!monoFill && (
        <>
          <path
            fill={`url(#${cursorTopId})`}
            d="M12 0.25L22.9 6.55L12 12.85L1.1 6.55L12 0.25Z"
          />
          <path
            fill={`url(#${cursorSideId})`}
            d="M12 12.85L22.9 6.55V17.45L12 23.75V12.85Z"
          />
          <path
            fill="#F8FAFC"
            d="M22.26 6.95L12.14 22.86C12.06 22.98 11.88 22.92 11.88 22.78V12.33C11.88 12.09 11.75 11.87 11.54 11.75L1.57 6.56C1.45 6.49 1.5 6.3 1.64 6.3H21.91C22.22 6.3 22.42 6.66 22.26 6.95Z"
          />
          <path
            stroke="#38BDF8"
            strokeOpacity="0.45"
            strokeWidth="0.6"
            d="M12 0.45L22.65 6.6V17.4L12 23.55L1.35 17.4V6.6L12 0.45Z"
          />
        </>
      )}
    </svg>
  );
}
