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
import classicMarioImg from '../assets/images/classic_2d_platformer_1798819881884.jpg';
import classicLudoImg from '../assets/images/classic_2d_ludo_1798819815512.jpg';
import classicCarromImg from '../assets/images/classic_2d_carrom_1798819814531.jpg';
import classicPoolImg from '../assets/images/classic_2d_pool_clean.jpg';
import classicChessImg from '../assets/images/classic_2d_chess_1798819867090.jpg';
import classicTetrisImg from '../assets/images/classic_2d_tetris_1798819833252.jpg';
import classicPacmanImg from '../assets/images/classic_2d_pacman_1798819832636.jpg';
import classicSnakeImg from '../assets/images/classic_2d_snake_1798819867097.jpg';
import quenqMinecraftImg from '../assets/images/quenq_minecraft.jpg';
import quenqViceCityImg from '../assets/images/quenq_vice_city.jpg';
import quenqSanAndreasImg from '../assets/images/quenq_san_andreas.jpg';
import quenqGta3Img from '../assets/images/quenq_gta_3.jpg';
import quenqProjectIgiImg from '../assets/images/quenq_project_igi.jpg';
import quenqSupertuxkartImg from '../assets/images/quenq_supertuxkart.jpg';
import quenqZumaDeluxeImg from '../assets/images/quenq_zuma_deluxe.jpg';
import quenqDrDrivingImg from '../assets/images/quenq_dr_driving.jpg';
import quenqHillClimbRacingImg from '../assets/images/quenq_hill_climb_racing.jpg';
import quenqDiamondRushImg from '../assets/images/quenq_diamond_rush.jpg';
import quenqAngryBirdsChromeImg from '../assets/images/quenq_angry_birds_chrome.jpg';
import quenqPinballSpaceCadetImg from '../assets/images/quenq_pinball_space_cadet.jpg';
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
    genre: 'Superhero',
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
      `Superhero · ${game.subGenre}`,
      'Complete copy-paste-ready build prompt (Three.js / Canvas)',
      'Full controls, physics, audio, and restart loop included',
    ],
    ...(game.websiteUrl ? { websiteUrl: game.websiteUrl } : {}),
    ...(imageUrl ? { imageUrl } : {}),
    ...(imageSrcSet ? { imageSrcSet } : {}),
    imageAlt: `Cover art for ${game.title}, a superhero ${game.subGenre.toLowerCase()} game`,
    featured: game.featured,
    span: 'normal',
    source: 'curated',
    multiplayer: game.multiplayer,
    highGraphics: game.highGraphics,
    tags: ['Superhero', game.subGenre, 'Marvel'],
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

const CLASSIC_GAMES: ShowcaseProject[] = [
  {
    id: 'classic-super-mario-bros',
    index: '02',
    title: 'Super Mario Classic',
    category: 'Game',
    genre: 'Classic',
    plays: 14200,
    likes: 980,
    isNew: true,
    summary: 'Jump across brick platforms, smash coin blocks, dodge enemies, and rescue the kingdom in this timeless browser platformer.',
    description: 'Play the iconic side-scrolling platforming adventure straight in your browser with responsive keyboard controls, power-ups, hidden coin blocks, warp pipes, and nostalgic level design.',
    prompt: 'Build a responsive HTML5 side-scrolling retro platformer inspired by Super Mario Classic with smooth jump physics, coyote time, brick and question-mark coin blocks, mushroom power-ups, patrolling enemies, warp pipes, parallax hills, chiptune Web Audio SFX, score/timer HUD, lives system, and instant level restart.',
    promptWords: 45,
    year: 2027,
    released: 'January 2027',
    author: 'Classic Arcade',
    highlights: ['Timeless side-scrolling platforming', 'Instant keyboard browser play', 'Coin blocks, power-ups & warp pipes'],
    websiteUrl: 'https://supermarioplay.com/',
    imageUrl: classicMarioImg,
    imageAlt: 'Authentic 2D 8-bit pixel side-scrolling platformer game view for Super Mario Classic',
    featured: true,
    span: 'normal',
    source: 'curated',
    tags: ['Classic', 'Mario', 'Platformer', 'Kids', 'Arcade'],
  },
  {
    id: 'classic-ludo-online',
    index: '03',
    title: 'Ludo Classic Online',
    category: 'Game',
    genre: 'Indian Games',
    plays: 16800,
    likes: 1240,
    isNew: true,
    summary: 'Roll the dice and race all four tokens home in classic Ludo—play solo, locally with family, or online in private rooms.',
    description: 'The beloved classic tabletop board game playable instantly in any browser with smooth dice animations, 2-to-4 player matches, private room links, and quick casual sessions.',
    prompt: 'Build an online HTML5 classic Ludo board game for 2 to 4 players featuring a crisp four-color board, animated 3D-style dice rolls, safe star squares, token capture rules, extra turn on rolling a 6, smart AI bots, pass-and-play local mode, sound effects, and win celebration.',
    promptWords: 48,
    year: 2027,
    released: 'January 2027',
    author: 'LudoLive',
    highlights: ['2 to 4 player classic Ludo', 'Private rooms & AI opponents', 'Instant mobile & desktop play'],
    websiteUrl: 'https://playludolive.in/',
    imageUrl: classicLudoImg,
    imageAlt: 'Authentic 2D top-down Ludo board view for Ludo Classic Online',
    featured: true,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    tags: ['Classic', 'Ludo', 'Indian Games', 'Board', 'Multiplayer', 'Kids'],
  },
  {
    id: 'classic-carrom-board',
    index: '04',
    title: 'Carrom Board Classic',
    category: 'Game',
    genre: 'Indian Games',
    plays: 15400,
    likes: 1120,
    isNew: true,
    summary: 'Aim your striker, pocket the black and white coins, and cover the red queen in smooth physics-based classic Carrom.',
    description: 'Play classic Indian Carrom online against bots, friends in Pass & Play, or private rooms using realistic striker bounce physics directly inside your browser.',
    prompt: 'Build a realistic 2D HTML5 Carrom board game with a polished wooden frame, four corner pockets, 9 white and 9 black coins plus the red queen, smooth drag-to-aim striker with power arc, accurate elastic collision physics, friction damping, AI difficulty tiers, Pass & Play mode, and crisp wooden clack Web Audio.',
    promptWords: 53,
    year: 2027,
    released: 'January 2027',
    author: 'GameJar',
    highlights: ['Realistic striker & puck physics', 'Solo AI, Pass & Play & online rooms', 'Classic Indian tabletop experience'],
    websiteUrl: 'https://gamejar.in/games/carrom',
    imageUrl: classicCarromImg,
    imageAlt: 'Authentic 2D top-down Carrom board view for Carrom Board Classic',
    featured: true,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    tags: ['Classic', 'Carrom', 'Indian Games', 'Board', 'Multiplayer', 'Kids'],
  },
  {
    id: 'classic-8-ball-pool',
    index: '05',
    title: '8 Ball Pool Classic',
    category: 'Game',
    genre: 'Classic',
    plays: 18900,
    likes: 1380,
    isNew: true,
    summary: 'Line up precision shots, sink solids or stripes, and pocket the 8-ball in classic head-to-head browser billiards.',
    description: 'A smooth HTML5 billiards classic with crisp aim lines, spin control, realistic ball-to-ball collisions, and fast multiplayer matches straight in your browser.',
    prompt: 'Build a classic 8-ball pool billiards game in HTML5 Canvas with an emerald felt table, six pockets, cue ball and 15 numbered solids/stripes balls racked tightly, aim guideline with predicted deflection, pull-back shot power meter, realistic elastic collisions, turn switching, foul detection, and pocket drop audio.',
    promptWords: 49,
    year: 2027,
    released: 'January 2027',
    author: 'CrazyGames',
    highlights: ['Smooth aim & cue power physics', 'Classic solids vs stripes rules', 'Multiplayer & solo matches'],
    websiteUrl: 'https://www.crazygames.com/game/8-ball-pool-billiards-multiplayer',
    imageUrl: classicPoolImg,
    imageAlt: 'Authentic 2D top-down emerald billiards table view for 8 Ball Pool Classic',
    featured: true,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    highGraphics: false,
    tags: ['Classic', 'Pool', 'Billiards', 'Sports', 'Multiplayer'],
  },
  {
    id: 'classic-chess-online',
    index: '06',
    title: 'Classic Chess Online',
    category: 'Game',
    genre: 'Classic',
    plays: 17300,
    likes: 1290,
    isNew: true,
    summary: 'Challenge real players worldwide, solve daily tactics puzzles, or test your strategy against Stockfish AI for free.',
    description: 'Fast, ad-free classic chess straight in the browser with instant matchmaking, bullet/blitz/rapid time controls, move analysis, and computer opponents.',
    prompt: 'Build a clean interactive browser Chess game with full legal move validation, check/checkmate/stalemate detection, castling, en passant, pawn promotion, drag-and-drop and click-to-move pieces, move history sidebar, captured pieces display, chess clocks, minimax AI opponent, undo button, and crisp wood piece SFX.',
    promptWords: 45,
    year: 2027,
    released: 'January 2027',
    author: 'Lichess',
    highlights: ['Global online multiplayer chess', 'Built-in AI & puzzle trainer', 'Zero downloads, instant play'],
    websiteUrl: 'https://lichess.org/',
    imageUrl: classicChessImg,
    imageAlt: 'Authentic 2D top-down chessboard view for Classic Chess Online',
    featured: false,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    tags: ['Classic', 'Chess', 'Board', 'Strategy', 'Multiplayer'],
  },
  {
    id: 'classic-tetris',
    index: '07',
    title: 'Tetris Classic',
    category: 'Game',
    genre: 'Classic',
    plays: 13600,
    likes: 910,
    isNew: true,
    summary: 'Rotate, drop, and clear glowing rows in the official free browser version of the legendary falling-block puzzle game.',
    description: 'Stack classic tetromino shapes cleanly, chase multi-line clears and high scores, and enjoy instant keyboard or touch controls directly in your web browser.',
    prompt: 'Build a polished HTML5 Tetris block-stacking puzzle game with all seven standard tetrominoes, wall-kick rotation, ghost landing piece, hold slot, next-piece preview queue, soft drop, hard drop, progressive level speed, line-clear flash particles, combo multiplier scoring, and pause/restart controls.',
    promptWords: 43,
    year: 2027,
    released: 'January 2027',
    author: 'Tetris',
    highlights: ['Official classic falling blocks', 'Crisp ghost piece & line clears', 'Keyboard & touch ready'],
    websiteUrl: 'https://tetris.com/play-tetris',
    imageUrl: classicTetrisImg,
    imageAlt: 'Authentic flat 2D falling-block grid view for Tetris Classic',
    featured: false,
    span: 'normal',
    source: 'curated',
    tags: ['Classic', 'Tetris', 'Puzzle', 'Arcade', 'Kids'],
  },
  {
    id: 'classic-pacman',
    index: '08',
    title: 'Pac-Man Classic',
    category: 'Game',
    genre: 'Classic',
    plays: 12900,
    likes: 870,
    isNew: true,
    summary: 'Chomp every pellet in the neon arcade maze, grab power capsules, and outsmart four classic ghosts.',
    description: 'Relive the golden age of arcade gaming in your browser—fast maze chases, wrap-around tunnels, bonus fruits, and retro ghost pursuit AI.',
    prompt: 'Build a retro-modern HTML5 Pac-Man maze chase game with glowing neon labyrinth walls, dot pellets, four corner power pellets that turn ghosts vulnerable and blue, four ghosts with distinct chase/scatter AI, wrap-around side tunnels, bonus fruits, score multiplier, lives counter, and classic arcade SFX.',
    promptWords: 47,
    year: 2027,
    released: 'January 2027',
    author: 'Retro Arcade',
    highlights: ['Authentic maze chase gameplay', 'Four distinct ghost AI patterns', 'Instant keyboard arcade play'],
    websiteUrl: 'https://www.free80sarcade.com/pacman.php',
    imageUrl: classicPacmanImg,
    imageAlt: 'Authentic flat 2D pixel arcade maze view for Pac-Man Classic',
    featured: false,
    span: 'normal',
    source: 'curated',
    tags: ['Classic', 'Pac-Man', 'Arcade', 'Kids', 'Retro'],
  },
  {
    id: 'classic-snake',
    index: '09',
    title: 'Snake Classic',
    category: 'Game',
    genre: 'Classic',
    plays: 11800,
    likes: 760,
    isNew: true,
    summary: 'Steer your growing green snake, grab red apples, dodge your tail, and climb the high-score board.',
    description: 'The ultra-clean browser edition of classic Snake with crisp arrow/swipe controls, smooth grid movement, high score tracking, and instant restarts.',
    prompt: 'Build a sleek HTML5 classic Snake arcade game with responsive arrow/WASD and mobile swipe controls, smooth growing body segments on a geometric dark grid, glowing apple pickups, progressive speed scaling, wall/self collision detection, local high-score persistence, crisp Web Audio chimes, and instant restart.',
    promptWords: 45,
    year: 2027,
    released: 'January 2027',
    author: 'PlaySnake',
    highlights: ['Clean classic arcade feel', 'Arrow & mobile swipe controls', 'Instant high-score restarts'],
    websiteUrl: 'https://playsnake.org/',
    imageUrl: classicSnakeImg,
    imageAlt: 'Authentic flat 2D checkerboard grid view for Snake Classic',
    featured: false,
    span: 'normal',
    source: 'curated',
    tags: ['Classic', 'Snake', 'Arcade', 'Kids', 'Retro'],
  },
];

const QUENQ_AAA_GAMES: ShowcaseProject[] = [
  {
    id: 'quenq-gta-vice-city',
    index: '01',
    title: 'GTA: Vice City',
    category: 'Game',
    genre: 'AAA',
    plays: 24500,
    likes: 1840,
    isNew: true,
    summary: 'The 1986 Miami open-world action classic, running directly in your browser with no download.',
    description: 'Explore neon-lit 1986 Vice City straight in your browser via Quenq WebAssembly port—cruise oceanfront boulevards, steal sports cars, and tackle classic missions instantly.',
    prompt: 'Build a 3D open-world 1980s coastal Miami action driving game in WebGL/Three.js with palm-lined beachfront roads, retro sunset lighting, drivable sports cars with drift physics, dynamic traffic, pedestrian sidewalks, mission waypoints, mini-map radar, radio audio switcher, and keyboard/touch controls.',
    promptWords: 42,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['3D open-world WebAssembly port', 'Playable directly in browser', 'No download required'],
    websiteUrl: 'https://quenq.com/apps/vice-city/',
    imageUrl: quenqViceCityImg,
    imageAlt: 'Official Quenq cover preview for GTA: Vice City browser edition',
    featured: true,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'Open World', 'Action', 'Quenq'],
  },
  {
    id: 'quenq-gta-san-andreas',
    index: '02',
    title: 'GTA: San Andreas',
    category: 'Game',
    genre: 'AAA',
    plays: 26800,
    likes: 2040,
    isNew: true,
    summary: 'The iconic San Andreas open-world experience, running directly inside your modern web browser.',
    description: 'Roam the streets, drive vehicles, and revisit San Andreas straight inside your browser via Quenq—no heavy installation needed.',
    prompt: 'Build a sprawling 3D open-world urban driving and exploration game inspired by classic California neighborhoods in WebGL with drivable cars and bikes, day/night cycle lighting, mini-map navigation, physics collisions, character movement, camera orbit, and responsive keyboard controls.',
    promptWords: 38,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Full 3D San Andreas browser port', 'Open-world driving & exploration', 'Instant browser launch'],
    websiteUrl: 'https://quenq.com/apps/san-andreas/',
    imageUrl: quenqSanAndreasImg,
    imageAlt: 'Official Quenq cover preview for GTA: San Andreas browser edition',
    featured: true,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'Open World', 'Action', 'Quenq'],
  },
  {
    id: 'quenq-gta-3',
    index: '03',
    title: 'GTA 3',
    category: 'Game',
    genre: 'AAA',
    plays: 19400,
    likes: 1410,
    isNew: true,
    summary: 'The Liberty City 3D open-world classic, playable directly in your browser via Quenq.',
    description: 'Experience the groundbreaking 3D Liberty City sandbox directly in your browser with full WebAssembly performance on Quenq.',
    prompt: 'Build a 3D gritty rain-slicked city open-world driving action game in Three.js with multi-district roads, traffic cars, dynamic headlights, smooth vehicle handling, third-person character camera, mini-map radar, and urban ambient audio.',
    promptWords: 34,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['3D Liberty City browser port', 'WebAssembly performance', 'Zero installation required'],
    websiteUrl: 'https://quenq.com/apps/gta-3/',
    imageUrl: quenqGta3Img,
    imageAlt: 'Official Quenq cover preview for GTA 3 browser edition',
    featured: true,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'Open World', 'Action', 'Quenq'],
  },
  {
    id: 'quenq-project-igi',
    index: '04',
    title: 'Project I.G.I.',
    category: 'Game',
    genre: 'AAA',
    plays: 21200,
    likes: 1620,
    isNew: true,
    summary: 'The legendary 2000 tactical stealth FPS, running directly in your web browser on Quenq.',
    description: 'Infiltrate heavily guarded military bases, use binoculars and tactical stealth, and complete classic covert missions directly in your browser.',
    prompt: 'Build a 3D tactical stealth first-person shooter browser game in Three.js with expansive outdoor military compound terrain, patrolling guard AI with vision cones, binoculars zoom, silenced pistol and rifle switching, crouch stealth mechanics, objective markers, and crisp hit/footstep SFX.',
    promptWords: 40,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Classic 3D tactical stealth FPS', 'Outdoor military base missions', 'Direct browser play'],
    websiteUrl: 'https://quenq.com/apps/project-igi/',
    imageUrl: quenqProjectIgiImg,
    imageAlt: 'Official Quenq cover preview for Project I.G.I. browser edition',
    featured: true,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'FPS', 'Action', 'Quenq'],
  },
  {
    id: 'quenq-minecraft',
    index: '05',
    title: 'Minecraft',
    category: 'Game',
    genre: 'AAA',
    plays: 28900,
    likes: 2310,
    isNew: true,
    summary: 'The full browser sandbox experience with singleplayer worlds and online multiplayer.',
    description: 'Mine, craft, build massive voxel worlds, and join friends in multiplayer straight from your browser via Quenq.',
    prompt: 'Build a 3D voxel sandbox survival game in Three.js with procedurally generated terrain chunks, mining and block placement, hotbar inventory selector, day/night sky lighting, jump/sprint physics, water blocks, basic crafting recipes, and save/load local world support.',
    promptWords: 37,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Full 3D voxel sandbox', 'Singleplayer & multiplayer modes', 'Runs in browser'],
    websiteUrl: 'https://quenq.com/apps/minecraft/',
    imageUrl: quenqMinecraftImg,
    imageAlt: 'Official Quenq cover preview for Minecraft browser edition',
    featured: true,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    highGraphics: true,
    tags: ['AAA', '3D', 'Sandbox', 'Multiplayer', 'Kids', 'Quenq'],
  },
  {
    id: 'quenq-supertuxkart',
    index: '06',
    title: 'SuperTuxKart',
    category: 'Game',
    genre: 'AAA',
    plays: 14700,
    likes: 980,
    isNew: true,
    summary: 'Full 3D open-source kart racing with 20+ colorful tracks playable right in your browser.',
    description: 'Drift through 20+ lively 3D circuits, grab nitro boosts and power-ups, and race colorful mascots directly inside your browser via Quenq.',
    prompt: 'Build a vibrant 3D arcade kart racing game in Three.js with winding multi-lap tracks, drift boost mechanics, nitro pickups, playful power-up items, rival AI racers, lap counter, position HUD, countdown start, and energetic engine audio.',
    promptWords: 35,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Full 3D kart racing', '20+ browser-playable tracks', 'Power-ups & AI racers'],
    websiteUrl: 'https://quenq.com/apps/supertuxkart/',
    imageUrl: quenqSupertuxkartImg,
    imageAlt: 'Official Quenq cover preview for SuperTuxKart 3D browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'Racing', 'Kids', 'Quenq'],
  },
  {
    id: 'quenq-dr-driving',
    index: '07',
    title: 'Dr. Driving',
    category: 'Game',
    genre: 'AAA',
    plays: 16200,
    likes: 1120,
    isNew: true,
    summary: 'The hit urban driving challenge with all cars, missions, and online multiplayer.',
    description: 'Navigate busy city streets, park accurately, manage fuel, and race online rivals in this complete browser edition of Dr. Driving on Quenq.',
    prompt: 'Build a 3D urban driving simulator game in Three.js with realistic steering wheel and pedal controls, traffic lanes, turning signals, parking zone objectives, fuel gauge, damage meter, unlockable cars, and mission score grading.',
    promptWords: 34,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['3D city driving & parking', 'All cars & online multiplayer', 'Instant browser play'],
    websiteUrl: 'https://quenq.com/apps/dr-driving/',
    imageUrl: quenqDrDrivingImg,
    imageAlt: 'Official Quenq cover preview for Dr. Driving browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    multiplayer: true,
    highGraphics: true,
    tags: ['AAA', '3D', 'Driving', 'Multiplayer', 'Quenq'],
  },
  {
    id: 'quenq-hill-climb-racing',
    index: '08',
    title: 'Hill Climb Racing',
    category: 'Game',
    genre: 'AAA',
    plays: 17500,
    likes: 1290,
    isNew: true,
    summary: 'The full physics-based driving classic with all vehicles, stages, and upgrades.',
    description: 'Climb steep hills, collect coins, balance flips in mid-air, and upgrade your vehicles across all stages straight in your browser on Quenq.',
    prompt: 'Build a 2D physics-based hill climbing driving game in HTML5 Canvas with spring suspension wheels, gas and brake tilt controls, procedural hilly terrain stages, fuel canisters, collectible coins, mid-air flip bonuses, garage upgrades, and vehicle selector.',
    promptWords: 36,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Physics hill-climb driving', 'All vehicles, stages & upgrades', 'No download needed'],
    websiteUrl: 'https://quenq.com/apps/hill-climb-racing/',
    imageUrl: quenqHillClimbRacingImg,
    imageAlt: 'Official Quenq cover preview for Hill Climb Racing browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', 'Racing', 'Physics', 'Kids', 'Quenq'],
  },
  {
    id: 'quenq-zuma-deluxe',
    index: '09',
    title: 'Zuma Deluxe',
    category: 'Game',
    genre: 'AAA',
    plays: 15800,
    likes: 1090,
    isNew: true,
    summary: 'The classic 2003 PopCap marble-shooter, running natively in WebAssembly on Quenq.',
    description: 'Aim the stone frog idol, shoot colored spheres into winding chains, trigger combos, and stop the marbles from reaching the golden skull.',
    prompt: 'Build a polished 2D marble-shooter puzzle game in HTML5 Canvas with a rotating center launcher, curved spline ball track, match-3 color chain clearing, reverse/slow power-up spheres, combo multipliers, escalating temple levels, and crisp pop SFX.',
    promptWords: 36,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Native WebAssembly port', 'Classic temple marble-shooter', 'Zero installs required'],
    websiteUrl: 'https://quenq.com/apps/zuma-deluxe/',
    imageUrl: quenqZumaDeluxeImg,
    imageAlt: 'Official Quenq cover preview for Zuma Deluxe browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', 'Puzzle', 'Arcade', 'Classic', 'Quenq'],
  },
  {
    id: 'quenq-diamond-rush',
    index: '10',
    title: 'Diamond Rush',
    category: 'Game',
    genre: 'AAA',
    plays: 13900,
    likes: 940,
    isNew: true,
    summary: 'The beloved 2006 Gameloft puzzle adventure, preserved in pure JavaScript on Quenq.',
    description: 'Push boulders, dodge traps, collect sparkling diamonds, and explore ancient temples directly in your browser.',
    prompt: 'Build a classic 2D grid-based temple puzzle adventure game in HTML5 Canvas with boulder gravity physics, collectible gems, locked gates and switches, spike traps, checkpoint torches, multi-stage world map, and crisp retro chime SFX.',
    promptWords: 34,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Preserved pure-JS classic', 'Temple boulder-pushing puzzles', 'Instant mobile & desktop play'],
    websiteUrl: 'https://quenq.com/apps/diamond-rush/',
    imageUrl: quenqDiamondRushImg,
    imageAlt: 'Official Quenq cover preview for Diamond Rush browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', 'Puzzle', 'Adventure', 'Classic', 'Quenq'],
  },
  {
    id: 'quenq-angry-birds-chrome',
    index: '11',
    title: 'Angry Birds Chrome',
    category: 'Game',
    genre: 'AAA',
    plays: 16900,
    likes: 1180,
    isNew: true,
    summary: 'The complete slingshot physics web edition with unlimited Mighty Eagles on Quenq.',
    description: 'Pull back the slingshot, topple wooden and glass fortresses, and clear every stage in this complete browser version on Quenq.',
    prompt: 'Build a 2D physics slingshot destruction game in HTML5 Canvas with pull-back trajectory preview, distinct bird special abilities, destructible wood/glass/stone structures, rigid-body collision physics, star scoring, level progression, and satisfying crash audio.',
    promptWords: 33,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Complete slingshot web edition', 'Unlimited Mighty Eagles', 'Fun physics destruction'],
    websiteUrl: 'https://quenq.com/apps/angry-birds-chrome/',
    imageUrl: quenqAngryBirdsChromeImg,
    imageAlt: 'Official Quenq cover preview for Angry Birds Chrome browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', 'Physics', 'Puzzle', 'Kids', 'Quenq'],
  },
  {
    id: 'quenq-3d-pinball-space-cadet',
    index: '12',
    title: '3D Pinball: Space Cadet',
    category: 'Game',
    genre: 'AAA',
    plays: 15100,
    likes: 1050,
    isNew: true,
    summary: 'Experience the legendary 3D Windows XP Space Cadet pinball table in your browser.',
    description: 'Launch the silver ball, chain bumpers and ramps, complete space missions, and chase classic high scores directly in your browser on Quenq.',
    prompt: 'Build a classic 3D-styled retro sci-fi pinball table game in HTML5 Canvas with responsive left/right flippers, spring plunger launch, glowing bumpers, slingshots, upper ramps, mission lights, realistic ball bounce physics, tilt warning, high-score table, and authentic arcade pinball audio.',
    promptWords: 39,
    year: 2027,
    released: 'January 2027',
    author: 'Quenq',
    highlights: ['Iconic Windows XP 3D pinball', 'Authentic bumpers & missions', 'Runs natively in browser'],
    websiteUrl: 'https://quenq.com/apps/3d-pinball-space-cadet/',
    imageUrl: quenqPinballSpaceCadetImg,
    imageAlt: 'Official Quenq cover preview for 3D Pinball: Space Cadet browser edition',
    featured: false,
    span: 'normal',
    source: 'curated',
    highGraphics: true,
    tags: ['AAA', '3D', 'Arcade', 'Classic', 'Quenq'],
  },
];

const RAW_INITIAL_PROJECTS: ShowcaseProject[] = [
  ...FEATURED_CUSTOM_GAMES,
  ...QUENQ_AAA_GAMES,
  ...CLASSIC_GAMES,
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
      project.genre === 'AAA' ||
      project.genre === 'Superhero' ||
      project.genre === 'Marvel' ||
      project.genre === 'Indian Games' ||
      project.genre === 'Classic' ||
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
      ...(EXISTING_MARVEL_GAME_IDS.has(project.id) ? ['Superhero', 'Marvel'] : []),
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
