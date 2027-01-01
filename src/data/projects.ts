import importedGamesRaw from './importedGames.json';
import indianGamesRaw from './indianGames.json';
import marvelGamesRaw from './marvelGames.json';
import promptshippedGamesRaw from './promptshippedGames.json';
import vibegamerMultiplayerRaw from './vibegamerMultiplayer.json';
import vibemodeAppsRaw from './vibemodeApps.json';
import superheroTwitter3dGamesRaw from './superheroTwitter3dGames.json';
import marvelSpiderSwingImg from '../assets/images/marvel_spider_swing_1798631905924.webp';
import marvelSpiderSwing480 from '../assets/images/marvel_spider_swing_1798631905924-480w.webp';
import marvelRepulsorFlightImg from '../assets/images/marvel_repulsor_flight_1798631905325.webp';
import marvelRepulsorFlight480 from '../assets/images/marvel_repulsor_flight_1798631905325-480w.webp';
import marvelThunderBridgeImg from '../assets/images/marvel_thunder_bridge_1798631922296.webp';
import marvelThunderBridge480 from '../assets/images/marvel_thunder_bridge_1798631922296-480w.webp';
import marvelGammaSmashImg from '../assets/images/marvel_gamma_smash_1798631906441.webp';
import marvelGammaSmash480 from '../assets/images/marvel_gamma_smash_1798631906441-480w.webp';
import marvelShieldBounceImg from '../assets/images/marvel_shield_bounce_1798631904827.webp';
import marvelShieldBounce480 from '../assets/images/marvel_shield_bounce_1798631904827-480w.webp';
import marvelMultiverseSlingImg from '../assets/images/marvel_multiverse_sling_1798631938610.webp';
import marvelMultiverseSling480 from '../assets/images/marvel_multiverse_sling_1798631938610-480w.webp';
import marvelPantherDashImg from '../assets/images/marvel_panther_dash_1798631922521.webp';
import marvelPantherDash480 from '../assets/images/marvel_panther_dash_1798631922521-480w.webp';
import marvelClawRampageImg from '../assets/images/marvel_claw_rampage_1798631938564.webp';
import marvelClawRampage480 from '../assets/images/marvel_claw_rampage_1798631938564-480w.webp';
import kestrelOpenSkiesImg from '../assets/images/kestrel_open_skies_1798804410161.jpg';
import { auditProjectPrompt, type PromptSource } from './promptAudit';
import type { ProjectMediaItem } from '../lib/media';

export type ProjectCategory = 'Game' | 'App' | 'Dashboard';

export type DemoKey = 'orbital' | 'tactile' | 'sound' | 'grid';

export type ProceduralVariant = 'vector-chess' | 'solar-arc' | 'radar-field' | 'monolith-grid';

export interface ShowcaseProject {
  id: string;
  index: string;
  title: string;
  category: ProjectCategory;
  genre?: string;
  model?: string;
  plays?: number;
  likes?: number;
  isNew?: boolean;
  summary: string;
  description: string;
  prompt: string;
  promptWords: number;
  originalPrompt?: string;
  aiPrompt?: string;
  promptSource?: PromptSource;
  year: number;
  released: string;
  author: string;
  highlights: string[];
  websiteUrl?: string;
  ownerId?: string;
  imageUrl?: string;
  imageSrcSet?: string;
  imageAlt?: string;
  media?: ProjectMediaItem[];
  proceduralVariant?: ProceduralVariant;
  demoKey?: DemoKey;
  featured?: boolean;
  span?: 'wide' | 'normal';
  isUserSubmitted?: boolean;
  source?: 'onepromptgame' | 'promptshipped' | 'vibegamer' | 'vibemode' | 'curated';
  styles?: string[];
  tags?: string[];
  multiplayer?: boolean;
  highGraphics?: boolean;
  addedAtMs?: number;
}

interface RawVibeModeApp {
  slug: string;
  title: string;
  category: 'App' | 'Dashboard';
  segment: string;
  author: string;
  model: string;
  views: number;
  saves: number;
  plays: number;
  featured: boolean;
  added: string;
  imageUrl: string;
  websiteUrl: string;
  description: string;
  prompt: string;
  styles?: string[];
  industry?: string;
}

interface RawVibeGamerGame {
  slug: string;
  title: string;
  author: string;
  genre: string;
  model: string;
  plays: number;
  views?: number;
  likes?: number;
  multiplayer: boolean;
  highGraphics: boolean;
  priorityScore?: number;
  added: string;
  featured: boolean;
  imageUrl: string;
  websiteUrl: string;
  description: string;
  prompt: string;
  tags?: string[];
}

interface RawImportedGame {
  slug: string;
  title: string;
  author: string;
  genre: string;
  model: string;
  plays: number;
  added: string;
  hasBadge: boolean;
  imageUrl: string;
  websiteUrl: string;
  description: string;
  prompt: string;
}

interface RawPromptShippedGame {
  slug: string;
  title: string;
  author: string;
  genre: string;
  model: string;
  plays: number;
  added: string;
  featured: boolean;
  imageUrl: string;
  websiteUrl: string;
  description: string;
  prompt: string;
}

interface RawIndianGame {
  slug: string;
  title: string;
  author: string;
  subGenre: string;
  added: string;
  featured: boolean;
  multiplayer: boolean;
  highGraphics: boolean;
  imageUrl: string;
  websiteUrl: string;
  description: string;
  prompt: string;
}

interface RawMarvelGame {
  slug: string;
  title: string;
  author: string;
  subGenre: string;
  added: string;
  featured: boolean;
  multiplayer: boolean;
  highGraphics: boolean;
  imageKey: string;
  websiteUrl?: string;
  description: string;
  prompt: string;
}

interface RawCurated3dGame {
  slug: string;
  title: string;
  author: string;
  genre: string;
  collection: 'Superhero' | 'Twitter Pick';
  model: string;
  plays: number;
  added: string;
  featured: boolean;
  multiplayer: boolean;
  highGraphics: boolean;
  websiteUrl: string;
  description: string;
  prompt: string;
  tags: string[];
}

const MARVEL_BANNER_MAP: Record<string, { full: string; small: string }> = {
  'spider-swing': { full: marvelSpiderSwingImg, small: marvelSpiderSwing480 },
  'repulsor-flight': { full: marvelRepulsorFlightImg, small: marvelRepulsorFlight480 },
  'thunder-bridge': { full: marvelThunderBridgeImg, small: marvelThunderBridge480 },
  'gamma-smash': { full: marvelGammaSmashImg, small: marvelGammaSmash480 },
  'shield-bounce': { full: marvelShieldBounceImg, small: marvelShieldBounce480 },
  'multiverse-sling': { full: marvelMultiverseSlingImg, small: marvelMultiverseSling480 },
  'panther-dash': { full: marvelPantherDashImg, small: marvelPantherDash480 },
  'claw-rampage': { full: marvelClawRampageImg, small: marvelClawRampage480 },
};

const EXISTING_MARVEL_GAME_IDS = new Set<string>([
  'opg-swingverse',
  'opg-cinderglass',
  'ps-kestrel-nights-3d-web-swinging-game-built-with-claude',
]);

const EXISTING_INDIAN_GAME_IDS = new Set<string>([
  'opg-gali-gali',
  'ps-family-function-simulator-indian-family-game-vibe-coded',
  'ps-bollywood-at-st-pauls-unity-3d-browser-game-built-with-codex',
  'ps-india-street-run-browser-racing-game-built-with-codex',
  'ps-nouka-yatra-bengal-river-browser-game-vibe-coded',
]);

export const HERO_FEATURE_IMAGE = {
  url: '/src/assets/images/hero_showcase_monolith_1798348828481.jpg',
  alt: 'Frameless smoked-glass architectural display monolith floating over a matte obsidian stone plinth showing hairline orbital geometry',
};

export function countPromptWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

function formatAddedDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return 'December 2026';
  return parsed.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function cleanModelLabel(model: string): string | undefined {
  const trimmed = model.trim();
  if (!trimmed) return undefined;
  const lower = trimmed.toLowerCase();
  if (lower === 'model not stated' || lower === 'not stated') return undefined;
  return trimmed;
}

const LOW_GRAPHIC_PATTERN =
  /\b(pixel[\s-]?art|pixelated|8[\s-]?bit|16[\s-]?bit|sixteen[\s-]?bit|1[\s-]?bit|2[\s-]?bit|4[\s-]?bit|low[\s-]?res|ascii|text[\s-]?based|text adventure|interactive fiction|batch script|batch file|\.bat\b|quickbasic|dos game|trivia|quiz|jeopardy|hangman|tic[\s-]?tac[\s-]?toe|noughts and crosses|sudoku|word search|solitaire|idle clicker|clicker game|flappy|checkers|draughts|reversi|othello|chess|wordle|crossword|minesweeper|snake game|pong clone|brick[\s-]?breaker|terminal[\s-]?style|terminal rpg|retro terminal|monochrome terminal|console[\s-]?based|nes[\s-]?style|game[\s-]?boy|atari|commodore|c64|crt terminal)\b/i;

const LOW_GRAPHIC_SERIES_PATTERN = /\bcandle\s*crypt\b/i;

const LOW_QUALITY_EXTRA_PATTERN =
  /\b(idle|clicker|plinko|slot machine|slots|bingo|roulette|blackjack|poker|emoji|flashcard|typing test|reaction test|coloring book|stickman|doodle|guess the|would you rather|spin the wheel|coin toss|dice roller|magic 8|breakout|pong|snake|tetris|match[\s-]?3|hyper[\s-]?casual|prototype|unfinished)\b/i;

const NON_BROWSER_HOST_PATTERN =
  /(^|\.)(apps\.apple\.com|play\.google\.com|store\.steampowered\.com|x\.com|twitter\.com|youtube\.com|youtu\.be|reddit\.com|discord\.gg|claude\.ai|chatgpt\.com|notion\.site|medium\.com)$/i;

export function isLowGraphicGame(title: string, description: string, genre = ''): boolean {
  const haystack = `${title} ${description} ${genre}`;
  if (LOW_GRAPHIC_SERIES_PATTERN.test(title)) return true;
  if (/\b3d\b/i.test(haystack)) return false;
  return LOW_GRAPHIC_PATTERN.test(haystack) || LOW_QUALITY_EXTRA_PATTERN.test(haystack);
}

function isPlayableQualityGame(game: {
  title: string;
  description: string;
  genre: string;
  prompt: string;
  imageUrl: string;
  websiteUrl: string;
}): boolean {
  if (!game.imageUrl || !/^https?:\/\//i.test(game.imageUrl)) return false;
  if (!game.websiteUrl || !/^https?:\/\//i.test(game.websiteUrl)) return false;
  try {
    const hostname = new URL(game.websiteUrl).hostname;
    if (NON_BROWSER_HOST_PATTERN.test(hostname)) return false;
  } catch {
    return false;
  }
  if ((game.description || '').trim().length < 40) return false;
  if ((game.prompt || '').trim().length < 25) return false;
  return !isLowGraphicGame(game.title, game.description, game.genre);
}

const MIN_POPULAR_GAME_PLAYS = 200;
const MIN_POPULAR_APP_PLAYS = 200;

const VIBEMODE_APPS: ShowcaseProject[] = (vibemodeAppsRaw as RawVibeModeApp[])
  .filter(
    (item) =>
      Boolean(item.imageUrl && /^https?:\/\//i.test(item.imageUrl)) &&
      Boolean(item.websiteUrl && /^https?:\/\//i.test(item.websiteUrl)) &&
      (item.featured || item.plays === 0 || item.plays >= MIN_POPULAR_APP_PLAYS)
  )
  .map((item, idx) => {
    const cleanModel = cleanModelLabel(item.model);
    const yearMatch = item.added.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 2026;
    const summary =
      item.description.length > 140
        ? `${item.description.slice(0, 137).trim()}...`
        : item.description;

    const highlights = [`Segment: ${item.segment}`];
    if (item.views > 0) {
      highlights.push(`${item.views.toLocaleString()} visits · ${item.saves.toLocaleString()} saves`);
    } else if (item.saves > 0) {
      highlights.push(`${item.saves.toLocaleString()} community saves`);
    }
    if (cleanModel) {
      highlights.push(`Built with ${cleanModel}`);
    }
    if (item.styles && item.styles.length > 0) {
      highlights.push(`Style: ${item.styles.slice(0, 2).join(', ')}`);
    }

    return {
      id: `vm-${item.slug}`,
      index: String(idx + 1).padStart(2, '0'),
      title: item.title,
      category: item.category,
      genre: item.segment,
      model: cleanModel,
      plays: item.plays,
      likes: item.saves > 0 ? item.saves : 0,
      isNew: false,
      summary,
      description: item.description,
      prompt: item.prompt,
      promptWords: countPromptWords(item.prompt),
      year,
      released: formatAddedDate(item.added),
      author: item.author,
      highlights,
      websiteUrl: item.websiteUrl,
      imageUrl: item.imageUrl,
      imageAlt: `Preview of ${item.title}, a ${item.segment.toLowerCase()} ${item.category.toLowerCase()} by ${item.author}`,
      featured: item.featured,
      span: 'normal',
      source: 'vibemode',
      ...(item.styles ? { styles: item.styles } : {}),
    };
  });

const VIBEGAMER_MULTIPLAYER_GAMES: ShowcaseProject[] = (
  vibegamerMultiplayerRaw as RawVibeGamerGame[]
)
  .filter((game) => isPlayableQualityGame(game))
  .map((game, idx) => {
    const cleanModel = cleanModelLabel(game.model);
    const yearMatch = game.added.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 2026;
    const summary =
      game.description.length > 140
        ? `${game.description.slice(0, 137).trim()}...`
        : game.description;

    const highlights = [
      'Multiplayer browser game',
      game.highGraphics ? 'High-graphics 3D visuals' : `Genre: ${game.genre}`,
      game.plays > 0
        ? `${game.plays.toLocaleString()} plays${game.likes && game.likes > 0 ? ` · ${game.likes.toLocaleString()} likes` : ''}`
        : 'Top-rated community multiplayer pick',
    ];
    if (cleanModel) {
      highlights.push(`Built with ${cleanModel}`);
    }

    return {
      id: `vg-${game.slug}`,
      index: String(idx + 1).padStart(2, '0'),
      title: game.title,
      category: 'Game',
      genre: game.genre,
      model: cleanModel,
      plays: game.plays,
      likes: typeof game.likes === 'number' && game.likes > 0 ? game.likes : 0,
      isNew: false,
      summary,
      description: game.description,
      prompt: game.prompt,
      promptWords: countPromptWords(game.prompt),
      year,
      released: formatAddedDate(game.added),
      author: game.author,
      highlights,
      websiteUrl: game.websiteUrl,
      imageUrl: game.imageUrl,
      imageAlt: `Screenshot of ${game.title}, a multiplayer ${game.genre.toLowerCase()} game by ${game.author}`,
      featured: true,
      span: 'normal',
      source: 'vibegamer',
      multiplayer: game.multiplayer,
      highGraphics: game.highGraphics,
      ...(game.tags ? { tags: game.tags } : {}),
    };
  });

const IMPORTED_GAMES: ShowcaseProject[] = (importedGamesRaw as RawImportedGame[])
  .filter((game) => isPlayableQualityGame(game))
  .map((game, idx) => {
    const cleanModel = cleanModelLabel(game.model);
    const yearMatch = game.added.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 2026;
    const summary =
      game.description.length > 140
        ? `${game.description.slice(0, 137).trim()}...`
        : game.description;

    return {
      id: `opg-${game.slug}`,
      index: String(idx + 1).padStart(2, '0'),
      title: game.title,
      category: 'Game',
      genre: game.genre,
      model: cleanModel,
      plays: game.plays,
      isNew: game.plays === 0,
      summary,
      description: game.description,
      prompt: game.prompt,
      promptWords: countPromptWords(game.prompt),
      year,
      released: formatAddedDate(game.added),
      author: game.author,
      highlights: [
        `Genre: ${game.genre}`,
        cleanModel ? `Built with ${cleanModel}` : 'Browser-playable AI-built game',
        game.plays > 0
          ? `${game.plays.toLocaleString()} recorded plays`
          : 'Newly added to the showcase',
      ],
      websiteUrl: game.websiteUrl,
      imageUrl: game.imageUrl,
      imageAlt: `Screenshot of ${game.title}, a ${game.genre.toLowerCase()} game by ${game.author}`,
      span: 'normal',
      source: 'onepromptgame',
    };
  }
);

const PROMPTSHIPPED_GAMES: ShowcaseProject[] = (promptshippedGamesRaw as RawPromptShippedGame[])
  .filter((game) => isPlayableQualityGame(game))
  .map((game, idx) => {
    const cleanModel = cleanModelLabel(game.model);
    const yearMatch = game.added.match(/^(\d{4})/);
    const year = yearMatch ? Number(yearMatch[1]) : 2026;
    const summary =
      game.description.length > 140
        ? `${game.description.slice(0, 137).trim()}...`
        : game.description;

    return {
      id: `ps-${game.slug}`,
      index: String(idx + 1).padStart(2, '0'),
      title: game.title,
      category: 'Game',
      genre: game.genre,
      model: cleanModel,
      plays: game.plays,
      isNew: game.plays === 0,
      summary,
      description: game.description,
      prompt: game.prompt,
      promptWords: countPromptWords(game.prompt),
      year,
      released: formatAddedDate(game.added),
      author: game.author,
      highlights: [
        `Genre: ${game.genre}`,
        cleanModel ? `Built with ${cleanModel}` : 'Browser-playable AI-built game',
        'Featured in the PromptShipped directory',
      ],
      websiteUrl: game.websiteUrl,
      imageUrl: game.imageUrl,
      imageAlt: `Screenshot of ${game.title}, a ${game.genre.toLowerCase()} game by ${game.author}`,
      featured: game.featured,
      span: 'normal',
      source: 'promptshipped',
    };
  }
);

const CURATED_EXTRAS: ShowcaseProject[] = [
  {
    id: 'orbital-drift',
    index: '01',
    title: 'Orbital Drift',
    category: 'Game',
    genre: 'Arcade',
    plays: 1840,
    summary: 'Gravity-slingshot arcade game played around a single basalt core.',
    description:
      'Launch compact probes tangent to a central mass, bend trajectories across layered orbital rings, and collect calibration beacons before momentum carries you out of bounds.',
    prompt:
      'Build "Orbital Drift" — a complete, fully playable 2D gravity-slingshot arcade game built with HTML5 Canvas 2D and vanilla JavaScript in a single self-contained index.html file.\n\nGAME CONCEPT & SETTING:\nLaunch sleek white-and-coral micro-probes tangent to a dark central basalt planet surrounded by luminous concentric orbital rings and glowing golden calibration beacons floating in deep slate space. Curve trajectories using real gravity before momentum slings you into deep space or into the planet surface.\n\nCORE GAMEPLAY LOOP & MECHANICS:\n- Real-time inverse-square gravity physics (F = G*M/r^2) driving smooth orbital arcs around the planet core.\n- Click/drag or hold-and-release slingshot launch with a dotted live trajectory prediction preview showing the next 60 physics steps.\n- Golden beacon rings grant combo multipliers when collected inside a single orbit; passing near the inner atmosphere grants a high-risk "Skim" bonus.\n- Escalating sectors introduce dual gravity wells, drifting asteroid hazards, and moving boost gates.\n\nCONTROLS (DESKTOP & MOBILE):\n- Click/touch and drag to aim launch vector and speed; release to fire probe.\n- R or tap Retry for instant relaunch; Esc / P to pause.\n\nVISUALS, CAMERA & AUDIO:\n- Deep cerulean-obsidian starfield gradient, crisp planet rim glow, silky fading plasma trails behind probes, pulsing golden beacon rings, impact spark bursts.\n- Web Audio API SFX: subtle slingshot charge hum, whoosh launch, harmonic beacon chimes ascending with combos, soft gravity skim tone, and crash thud.\n\nUI, GAME STATES & POLISH:\n- Full Start Screen with live orbiting demo probe, Play button, and concise aim hint.\n- Minimal HUD: Score, combo multiplier, sector, best score saved in localStorage, mute toggle.\n- Fixed-timestep physics (dt clamped <= 0.05s), DPR-scaled responsive canvas filling viewport, instant zero-reload Restart, zero external dependencies.',
    promptWords: 278,
    year: 2026,
    released: 'December 2026',
    author: 'Maya Takahashi',
    highlights: [
      'Real-time inverse-square gravity physics on a 60fps canvas',
      'Single-click launch mechanic with trajectory trail rendering',
      'Automatic local best-score persistence across runs',
    ],
    imageUrl: '/src/assets/images/game_orbital_arcade_1798351921128.webp',
    imageSrcSet:
      '/src/assets/images/game_orbital_arcade_1798351921128-480w.webp 480w, /src/assets/images/game_orbital_arcade_1798351921128.webp 800w',
    imageAlt:
      'Sleek white and coral starship tracing a glowing blue plasma arc through golden boost rings around a cerulean planet',
    demoKey: 'orbital',
    featured: true,
    span: 'normal',
  },
  {
    id: 'tactile-grid',
    index: '02',
    title: 'Tactile Grid',
    category: 'Game',
    genre: 'Puzzle',
    plays: 1290,
    summary: 'Architectural light-conduit puzzle built from rotating frosted blocks.',
    description:
      'Rotate precision geometric segments to complete an unbroken beam from emitter to receiver. Calm spatial feedback rewards economy of movement rather than twitch speed.',
    prompt:
      'Build "Tactile Grid" — a complete, fully playable isometric optical-conduit puzzle game built with HTML5 Canvas 2D or clean SVG/CSS Grid and vanilla JavaScript in a single self-contained index.html file.\n\nGAME CONCEPT & SETTING:\nRotate minimalist sunlit architectural blocks (coral arches, mint frosted cubes, brass prism junctions, and golden light emitters) arranged on a crisp floating board until a continuous luminous beam connects every emitter to every receiver.\n\nCORE GAMEPLAY LOOP & MECHANICS:\n- Grid puzzle progression from 4x4 introductory layouts up to 7x7 multi-emitter prism boards across 18 procedurally verified solvable levels.\n- Real-time graph traversal (BFS/DFS) runs immediately after every tile rotation, illuminating connected optical channels in glowing gold and unlit segments in cool frosted glass.\n- Move counter, par score targets (1–3 stars), Undo last move, Reset board, and Quick Scramble for endless practice puzzles.\n- Guaranteed solvability: generate levels by starting from a valid solved path network and applying random rotations.\n\nCONTROLS (DESKTOP & MOBILE):\n- Click / Tap any rotatable tile to turn it 90 degrees clockwise (Right-click for counter-clockwise).\n- Keyboard support: Arrow keys move tile focus, Space/Enter rotates, Z undoes, R resets.\n\nVISUALS, CAMERA & AUDIO:\n- Soft sky-blue architectural backdrop, tactile layered bevel shadows, smooth 180ms easing rotation animations, pulsing golden beam flow, celebratory shimmer wave on solve.\n- Web Audio API SFX: crisp ceramic click on rotate, gentle rising harmonic hum as more nodes energize, warm chord flourish on puzzle completion.\n\nUI, GAME STATES & POLISH:\n- Clean Start Screen with level selector grid, live star counts persisted in localStorage, and Play button.\n- Minimal HUD: Level #, Moves / Par, Undo, Reset, Mute.\n- Level Complete modal with star rating, Next Level, and zero external image or audio files.',
    promptWords: 287,
    year: 2026,
    released: 'November 2026',
    author: 'Devon Patel',
    highlights: [
      'Connected graph traversal highlights live energized channels immediately',
      'Move counter and instant completion recognition on every solve',
      'Deterministic reset and quick scramble for fresh layouts',
    ],
    imageUrl: '/src/assets/images/game_isometric_puzzle_1798351922592.webp',
    imageSrcSet:
      '/src/assets/images/game_isometric_puzzle_1798351922592-480w.webp 480w, /src/assets/images/game_isometric_puzzle_1798351922592.webp 800w',
    imageAlt:
      'Sunlit isometric architectural puzzle of coral arches, mint glass cubes, and a golden light beam set against pale sky blue',
    demoKey: 'tactile',
    span: 'normal',
  },
  {
    id: 'patch-small-magic',
    index: '03',
    title: 'Small Magic',
    category: 'Game',
    genre: 'Action',
    plays: 308420,
    likes: 3043,
    isNew: true,
    summary:
      'Staff magic in a painted meadow with fifteen spells, online wizard duels, and a fight against Hyperion.',
    description:
      'Staff magic in a painted meadow. Fight Hyperion, the Sun That Walks, duel another wizard online, or wander the sandbox with fifteen spells: a black hole, winding back time, a cut that slices a tower in two, a moon made out of the meadow, a sun you throw from the sky, Doom, and the Shrine.',
    prompt:
      'Build "Small Magic" — a complete, fully playable 3D painted-meadow spellcasting action sandbox built with Three.js (loaded via CDN) and vanilla JavaScript in a single self-contained index.html file.\n\nGAME CONCEPT & SETTING:\nWield an arcane staff across a bright sunlit painterly meadow surrounded by swaying grass tufts, ancient stone towers, gentle hills, and distant clouds. Offer Sandbox Mode (experiment freely with spells), Boss Duel (fight Hyperion, the towering Sun That Walks), and Skirmish Arena (face fast AI rival wizards).\n\nCORE GAMEPLAY LOOP & MECHANICS:\n- Responsive 3rd-person movement, jump, glide-dash, and aimable staff casting.\n- Switchable spellbook wheel (keys 1–9 and scroll) featuring dramatic physics-driven spells: Gravity Black Hole (pulls props and enemies inward), Time Rewind (reverses recent object positions & clears damage), Dimensional Slice (splits target towers/boulders along a glowing cut plane), Meadow Moon (lifts terrain chunks into an orbiting sphere), Throw Sun (lob a blinding solar fireball with shockwave knockback), Arcane Blink, Ward Shield, Shock Nova, and Meteor Rain.\n- Multi-phase Hyperion boss fight with telegraphed solar beam sweeps, orbiting flame rings, and stagger windows.\n\nCONTROLS (DESKTOP & MOBILE):\n- WASD / Arrow Keys: move.\n- Mouse aim + Left Click: cast selected spell.\n- Right Click / Shift: dash / arcane blink.\n- 1–9 / Mouse Wheel / Tab: switch spells or open radial spell wheel.\n- E: Time Rewind burst. Space: jump.\n- Mobile touch overlay: left virtual stick, right CAST, BLINK, and spell switcher tray.\n\nVISUALS, CAMERA & AUDIO:\n- Stylized painterly meadow terrain, emerald-and-gold lighting, warm sky dome, glowing spell sigils, dramatic particle trails, screen shake on sun/black-hole impacts, destructible stone tower blocks.\n- Web Audio API SFX: crisp chime casts, deep black-hole bass rumble, shimmering rewind sweep, booming solar detonation, gentle meadow wind.\n\nUI, GAME STATES & POLISH:\n- Start Screen with mode selector (Sandbox / Boss Fight / AI Duel) and Play button.\n- Clean bottom spell bar, HP/mana arcs, boss HP bar when fighting Hyperion, pause/mute toggles.\n- Victory / KO summary with best duel time stored in localStorage and instant Restart.\n- Fixed-timestep simulation (dt clamped <= 0.05s), pooled particles, DPR-scaled canvas, zero external asset files.',
    promptWords: 334,
    year: 2026,
    released: 'December 2026',
    author: '@blendi',
    highlights: [
      'Top-played game with 308K+ recorded plays',
      'Fifteen spells across sandbox exploration, boss battle, and 1–4 player duels',
      'Painted-meadow 3D visuals runnable directly in the browser',
    ],
    websiteUrl: 'https://patch.gg/play/blendi/small-magic',
    imageUrl:
      'https://cdn.patch.gg/media/levels/85/23/85233893e2cb0c54f71ddbd97b5183f2bc3cca6f67ebc08f39888d23517382ca/1280.webp',
    imageAlt:
      'Cover art for Small Magic, a painted-meadow wizard spellcasting game on patch.gg',
    featured: true,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    highGraphics: true,
    tags: ['Sandbox', 'Action', 'Simulation', 'Multiplayer', 'patch.gg'],
  },
];

const INDIAN_GAMES: ShowcaseProject[] = (indianGamesRaw as RawIndianGame[]).map((game, idx) => {
  const yearMatch = game.added.match(/^(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : 2026;
  const summary =
    game.description.length > 140
      ? `${game.description.slice(0, 137).trim()}...`
      : game.description;

  let host = 'bumshi.com';
  try {
    host = new URL(game.websiteUrl).hostname.replace(/^www\./i, '');
  } catch {
    host = 'bumshi.com';
  }
  const isBumshi = host === 'bumshi.com';

  const highlights = [
    `Indian Games · ${game.subGenre}`,
    game.multiplayer
      ? `Free browser multiplayer game on ${host}`
      : `Free instant browser game on ${host}`,
  ];
  if (game.highGraphics) {
    highlights.push('Rich 3D browser visuals with no download needed');
  }

  return {
    id: isBumshi ? `bumshi-${game.slug}` : `indian-${game.slug}`,
    index: String(idx + 1).padStart(2, '0'),
    title: game.title,
    category: 'Game',
    genre: 'Indian Games',
    plays: 0,
    isNew: true,
    summary,
    description: game.description,
    prompt: game.prompt,
    promptWords: countPromptWords(game.prompt),
    year,
    released: formatAddedDate(game.added),
    author: game.author,
    highlights,
    websiteUrl: game.websiteUrl,
    imageUrl: game.imageUrl,
    imageAlt: isBumshi
      ? `Cover image of ${game.title}, an Indian ${game.subGenre.toLowerCase()} browser game from bumshi`
      : `Cover image of ${game.title}, an Indian ${game.subGenre.toLowerCase()} browser game on ${host}`,
    featured: game.featured,
    span: 'normal',
    source: 'curated',
    multiplayer: game.multiplayer,
    highGraphics: game.highGraphics,
    tags: [
      'Indian Games',
      ...(isBumshi ? ['bumshi'] : []),
      game.subGenre,
      ...(game.multiplayer ? ['Multiplayer'] : []),
    ],
  };
});

const MARVEL_GAMES: ShowcaseProject[] = (marvelGamesRaw as RawMarvelGame[]).map((game, idx) => {
  const yearMatch = game.added.match(/^(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : 2026;
  const summary =
    game.description.length > 140
      ? `${game.description.slice(0, 137).trim()}...`
      : game.description;
  const banner = MARVEL_BANNER_MAP[game.imageKey];
  const imageUrl = banner?.full;
  const imageSrcSet = banner ? `${banner.small} 480w, ${banner.full} 800w` : undefined;

  return {
    id: `marvel-${game.slug}`,
    index: String(idx + 1).padStart(2, '0'),
    title: game.title,
    category: 'Game',
    genre: 'Marvel',
    plays: 0,
    isNew: true,
    summary,
    description: game.description,
    prompt: game.prompt,
    promptWords: countPromptWords(game.prompt),
    year,
    released: formatAddedDate(game.added),
    author: game.author,
    highlights: [
      `Marvel · ${game.subGenre}`,
      'Complete copy-paste-ready build prompt (Three.js / Canvas)',
      'Full controls, physics, audio, and restart loop included',
    ],
    ...(game.websiteUrl ? { websiteUrl: game.websiteUrl } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageSrcSet ? { imageSrcSet } : {}),
    imageAlt: `Cover art for ${game.title}, a Marvel-inspired ${game.subGenre.toLowerCase()} game`,
    featured: game.featured,
    span: 'normal',
    source: 'curated',
    multiplayer: game.multiplayer,
    highGraphics: game.highGraphics,
    tags: ['Marvel', game.subGenre, 'Superhero'],
  };
});

const PROCEDURAL_VARIANTS: ProceduralVariant[] = [
  'solar-arc',
  'vector-chess',
  'radar-field',
  'monolith-grid',
];

const SUPERHERO_TWITTER_3D_GAMES: ShowcaseProject[] = (
  superheroTwitter3dGamesRaw as RawCurated3dGame[]
)
  .filter((game) => game.collection !== 'Twitter Pick')
  .map((game, idx) => {
  const yearMatch = game.added.match(/^(\d{4})/);
  const year = yearMatch ? Number(yearMatch[1]) : 2026;
  const summary =
    game.description.length > 140
      ? `${game.description.slice(0, 137).trim()}...`
      : game.description;

  let host = 'web';
  try {
    host = new URL(game.websiteUrl).hostname.replace(/^www\./i, '');
  } catch {
    host = 'web';
  }

  const categoryGenre = 'Superhero';
  const highlights = [
    `${categoryGenre} · ${game.genre}`,
    game.multiplayer
      ? `Playable 3D multiplayer game on ${host}`
      : `Playable 3D browser game on ${host}`,
    'High-graphics 3D gameplay — instant play with no download',
  ];

  return {
    id: `st3d-${game.slug}`,
    index: String(idx + 1).padStart(2, '0'),
    title: game.title,
    category: 'Game',
    genre: categoryGenre,
    model: game.model || 'WebGL / Three.js',
    plays: game.plays,
    isNew: true,
    summary,
    description: game.description,
    prompt: game.prompt,
    promptWords: countPromptWords(game.prompt),
    year,
    released: formatAddedDate(game.added),
    author: game.author,
    highlights,
    websiteUrl: game.websiteUrl,
    proceduralVariant: PROCEDURAL_VARIANTS[idx % PROCEDURAL_VARIANTS.length],
    imageAlt: `Procedural cover artwork for ${game.title}, a 3D ${game.genre.toLowerCase()} game by ${game.author}`,
    featured: game.featured,
    span: 'normal',
    source: 'curated',
    multiplayer: game.multiplayer,
    highGraphics: game.highGraphics,
    tags: game.tags,
  };
});

const FEATURED_CUSTOM_GAMES: ShowcaseProject[] = [
  {
    id: 'kestrel-open-skies',
    index: '01',
    title: 'Kestrel | Skyline',
    category: 'Game',
    genre: 'Action',
    plays: 0,
    likes: 0,
    isNew: true,
    summary:
      'Soar across Manhattan with grapple swinging, free flight, gliding, diving, and story missions across Day, Sunset, and Night skies.',
    description:
      'An open-sky 3D skyline traversal game set above Manhattan. Switch between Free Flight, Story Mode (Last Signal), and 4 Challenge chapters with responsive grappling, gliding, diving, and zip boosts. Toggle Day, Night, or Sunset lighting, Performance/Balanced/Ultra graphics, illustrated suits, swing assist, and an interactive New York city map with full keyboard and mobile touch controls.',
    prompt:
      'Build "Kestrel | Skyline" — a 3D open-world Manhattan skyline swinging and flight browser game with dark twilight theming. Include Free Flight, Story Mode (Last Signal), and 4 Chapter Challenges with missions like Blackout. Support smooth grapple swing (E), glide (G), dive (Q), zip boost (X), run/steer/brake (WASD), jump/pull-up (Space), speed boost (Shift), city map (Tab), and responsive mobile drag-to-steer and touch action buttons. Add Day/Sunset/Night time-of-day cycling (T), Performance/Balanced/Ultra quality presets, illustrated suit options, swing assist, minimal flight HUD, audio/voice toggles, and a sleek angled title screen.',
    promptWords: 92,
    year: 2027,
    released: 'January 2027',
    addedAtMs: Date.parse('2027-01-01T11:52:00Z'),
    author: 'Kestrel Studios',
    highlights: [
      'Free Flight, Story Mode (Last Signal) & 4 Chapter Challenges',
      'Grapple swing, glide, dive, zip boost & Manhattan city map',
      'Day, Sunset & Night lighting with Performance/Balanced/Ultra modes',
      'Keyboard & mobile touch controls with swing assist',
    ],
    websiteUrl: 'https://kestrel-open-skies.kestrelstudios.workers.dev/?theme=dark',
    imageUrl: kestrelOpenSkiesImg,
    imageAlt: 'Kestrel | Skyline hero soaring across a twilight Manhattan skyline on a golden tether',
    featured: true,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['3D', 'Flight', 'Open World', 'Action'],
  },
];

const RAW_INITIAL_PROJECTS: ShowcaseProject[] = [
  ...FEATURED_CUSTOM_GAMES,
  ...MARVEL_GAMES,
  ...INDIAN_GAMES,
  ...VIBEGAMER_MULTIPLAYER_GAMES,
  ...VIBEMODE_APPS,
  ...IMPORTED_GAMES,
  ...CURATED_EXTRAS,
  ...PROMPTSHIPPED_GAMES,
  ...SUPERHERO_TWITTER_3D_GAMES,
];

const seenUrls = new Set<string>();
const seenTitleKeys = new Set<string>();

export const INITIAL_PROJECTS: ShowcaseProject[] = RAW_INITIAL_PROJECTS.filter((project) => {
  const hasRealCover = Boolean(project.imageUrl?.trim()) || Boolean(project.media && project.media.length > 0);
  if (!hasRealCover) return false;
  const hasPlayableTarget = Boolean(project.websiteUrl?.trim()) || Boolean(project.demoKey);
  if (!hasPlayableTarget) return false;
  if (project.category === 'Game') {
    const isCuratedSpecial =
      project.genre === 'Marvel' ||
      project.genre === 'Indian Games' ||
      EXISTING_MARVEL_GAME_IDS.has(project.id) ||
      EXISTING_INDIAN_GAME_IDS.has(project.id) ||
      Boolean(project.demoKey) ||
      Boolean(project.highGraphics);
    if (!isCuratedSpecial && (project.plays ?? 0) < MIN_POPULAR_GAME_PLAYS) {
      return false;
    }
  }
  const titleKey = `${project.category}:${project.title.trim().toLowerCase()}`;
  const urlKey = project.websiteUrl ? project.websiteUrl.trim().toLowerCase().replace(/\/+$/, '') : '';
  if (seenTitleKeys.has(titleKey)) return false;
  if (urlKey && seenUrls.has(urlKey)) return false;
  seenTitleKeys.add(titleKey);
  if (urlKey) seenUrls.add(urlKey);
  return true;
}).map((project, idx) => {
  const mergedTags = Array.from(
    new Set([
      ...(project.tags ?? []),
      ...(EXISTING_INDIAN_GAME_IDS.has(project.id) ? ['Indian Games'] : []),
      ...(EXISTING_MARVEL_GAME_IDS.has(project.id) ? ['Marvel'] : []),
    ])
  );
  const audited = auditProjectPrompt({
    id: project.id,
    title: project.title,
    category: project.category,
    genre: project.genre,
    model: project.model,
    author: project.author,
    description: project.description,
    prompt: project.prompt,
    styles: project.styles,
    tags: mergedTags.length > 0 ? mergedTags : undefined,
    multiplayer: project.multiplayer,
    highGraphics: project.highGraphics,
    websiteUrl: project.websiteUrl,
  });
  return {
    ...project,
    index: String(idx + 1).padStart(2, '0'),
    ...(mergedTags.length > 0 ? { tags: mergedTags } : {}),
    prompt: audited.prompt,
    promptWords: audited.promptWords,
    originalPrompt: audited.originalPrompt,
    promptSource: audited.promptSource,
  };
});
