import type { BlogPost } from '../lib/blog';

/**
 * Evergreen practical guides authored by VibeZode Editorial.
 * Always readable in /blog/:slug even when no custom Firestore posts or live RSS feeds are loaded.
 */
export const EDITORIAL_BLOG_POSTS: BlogPost[] = [
  {
    id: 'guide-single-prompt-3d-browser-game',
    slug: 'single-prompt-3d-browser-game-guide',
    title: 'How to Write a Single Prompt That Builds a Playable 3D Browser Game',
    excerpt:
      'A practical structure for turning a short game idea into a responsive, self-contained Three.js or Canvas browser game in one prompt.',
    category: 'AI Prompts',
    tags: ['AI Prompts', 'Three.js', '3D Games', 'Game Dev'],
    coverImageAlt: 'Guide to writing a single prompt for playable 3D browser games',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 4,
    seoTitle: 'How to Write a Single Prompt for a Playable 3D Browser Game',
    metaDescription:
      'Learn the exact prompt blueprint for building smooth, playable 3D browser games with clear controls, game loops, audio, and restart states.',
    relatedGameIds: ['opg-swingverse', 'opg-cinderglass'],
    content: `## Start With the Core Loop

Before describing graphics or menus, define what the player does in the first five seconds. A strong browser-game prompt states the objective, the failure condition, and how scoring or progression works in two to three clear sentences.

- Name the player verb: swing, drift, dodge, aim, slice, or build.
- Define one instant reward loop: combos, rings, waves, or checkpoints.
- Keep the first stage playable within one click from the start screen.

## Spell Out Controls for Desktop and Mobile

AI models routinely forget mobile touch controls unless you ask for them explicitly. Always list both keyboard/mouse bindings and touch equivalents in the same block.

- Desktop: WASD or Arrow keys, Space to jump or action, Shift to boost, Esc/P to pause.
- Mobile: left thumb virtual stick or swipe controls, right thumb action buttons sized comfortably for tapping.
- Prevent accidental page scrolling when arrow keys or spacebar are pressed.

## Lock Down Performance Guardrails

Browser games feel great when frame pacing stays steady across laptops and phones. Ask for these basics directly in your prompt:

- Fixed or clamped timestep (\`dt <= 0.05s\`) so tab-switching never breaks physics.
- Device pixel ratio scaling capped for crisp rendering without draining mobile GPUs.
- Instanced meshes or object pooling for projectiles, rings, buildings, and particles.
- Zero broken external image or audio dependencies—use procedural canvas textures and Web Audio API sound effects instead.

## Finish With Complete Game States

A demo becomes a real game when the start, pause, and retry loops work cleanly. End every prompt by requesting a minimal Start Screen, a compact HUD (score, timer or health, mute button), a Game Over summary with local high score persistence, and a zero-reload Restart button.`,
  },
  {
    id: 'guide-prompting-physics-controls-mobile',
    slug: 'prompting-physics-and-mobile-controls',
    title: 'Prompting Physics, Controls, and Mobile Touch Input for Web Games',
    excerpt:
      'Simple phrasing patterns that keep movement snappy, collision math fair, and touch controls responsive on phones and laptops.',
    category: 'Tutorials',
    tags: ['Controls', 'Physics', 'Mobile Gaming', 'Tutorials'],
    coverImageAlt: 'Tutorial on prompting game physics and mobile touch controls',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 3,
    seoTitle: 'Prompting Physics & Mobile Touch Controls for Browser Games',
    metaDescription:
      'Practical prompt tips for responsive physics, fair hitboxes, camera smoothing, and mobile touch overlays in AI-built browser games.',
    relatedGameIds: ['opg-swingverse'],
    content: `## Ask for Feel, Not Just Math

Instead of leaving movement vague, describe how controls should respond in player terms: snappy acceleration, slight air control, forgiving jump buffering, and coyote time right after leaving a ledge.

### Helpful Phrases to Reuse

- Use damped spring follow cameras so turns feel smooth instead of jittery.
- Keep hitboxes slightly more forgiving than visuals for player dodging and ring collection.
- Add brief hit-stop frames and subtle screen shake on heavy impacts or perfect parries.

## Prevent Physics Explosions

Ask the model to clamp delta time to \`0.05s\` and separate update logic from rendering. For fast projectiles or bouncing shields, specify continuous ray or swept collision checks so objects never tunnel through walls.

## Make Touch Controls Optional on Desktop

Request touch buttons that appear only on touch-capable devices or narrow viewports, keeping desktop screens clean and uncluttered while making phone gameplay effortless.`,
  },
  {
    id: 'guide-vibe-coding-from-idea-to-live',
    slug: 'vibe-coding-browser-games-idea-to-live',
    title: 'Vibe Coding Explained: From a Rough Idea to a Live Browser Game',
    excerpt:
      'How creators iterate quickly with AI coding tools—shipping a playable prototype first, then tightening visuals, sound, and level flow.',
    category: 'Vibe Coding',
    tags: ['Vibe Coding', 'AI Tools', 'Prototyping', 'Indie Dev'],
    coverImageAlt: 'Overview of vibe coding browser games from idea to live build',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 4,
    seoTitle: 'Vibe Coding Explained: Idea to Live Browser Game',
    metaDescription:
      'Learn how vibe coding speeds up browser game creation by shipping playable loops fast and polishing gameplay through focused iteration.',
    relatedGameIds: ['opg-cinderglass'],
    content: `## Build the Toy First

The biggest win of vibe coding is testing whether a mechanic is fun in minutes instead of weeks. Start with a single arena, a clean color palette, and one working action before adding shops, stories, or multiple biomes.

## Iterate in Focused Passes

Rather than asking for ten unrelated changes in one message, polish one layer per pass:

1. **Movement & Camera**: Make running, jumping, steering, or swinging feel joyful on its own.
2. **Feedback & Juice**: Add particle bursts, speed lines, sound effects via Web Audio API, and score popups.
3. **Readability & Contrast**: Separate playable surfaces, collectibles, and hazards clearly in both bright and dark scenes.
4. **Edge Cases**: Verify resize handling, mute toggles, restart resets, and mobile portrait/landscape layouts.

## Keep Every Build Shareable

Fast browser games shine when players can click **Play** and jump straight in with zero installs. Hosting a lightweight static build with a crisp cover image and clear controls summary helps more players discover and replay your work.`,
  },
  {
    id: 'guide-ai-changing-browser-gaming',
    slug: 'how-ai-is-changing-indie-browser-gaming',
    title: 'How AI Is Changing Indie and Browser Game Creation',
    excerpt:
      'Why small teams and solo creators are shipping experimental 2D and 3D web games faster than ever using prompt-driven workflows.',
    category: 'AI Games',
    tags: ['AI Games', 'Gaming News', 'Indie Games', 'WebGL'],
    coverImageAlt: 'How AI is shaping indie and browser game creation',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 3,
    seoTitle: 'How AI Is Changing Indie & Browser Game Creation',
    metaDescription:
      'Explore how modern AI coding and asset workflows help solo creators build and ship creative browser games at record speed.',
    relatedGameIds: ['opg-swingverse', 'opg-cinderglass'],
    content: `## Lower Barriers to Weird Ideas

Historically, even a small experimental game required weeks of boilerplate setup before anyone could test it. Today, AI-assisted development lets solo creators go from a quick sketch on paper to a playable WebGL or Canvas prototype in a single evening.

## The Return of Instant Web Games

Browser games are benefiting directly from faster iteration. Lightweight single-page builds load quickly on phones and laptops, need no app-store download, and can be shared with a single link.

## Taste and Playtesting Still Win

Faster code generation does not replace design judgment. The games players bookmark and replay are still the ones with clear rules, responsive controls, readable contrast, and satisfying moment-to-moment feedback.`,
  },
  {
    id: 'guide-arcade-ui-and-game-loops',
    slug: 'designing-crisp-arcade-ui-with-one-prompt',
    title: 'Designing Crisp Arcade UI and Game Loops With One Prompt',
    excerpt:
      'Keep HUDs uncluttered, typography readable, and restart flows instant so players spend their time playing instead of reading menus.',
    category: 'Gaming',
    tags: ['Game UI', 'Gaming', 'HUD Design', 'AI Prompts'],
    coverImageAlt: 'Designing crisp arcade UI and game loops in one prompt',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 3,
    seoTitle: 'Designing Crisp Arcade UI & Game Loops With One Prompt',
    metaDescription:
      'Practical tips for prompting clean HUDs, instant start screens, and satisfying game-over flows for browser games.',
    relatedGameIds: [],
    content: `## Keep the HUD Whisper-Quiet

Players only need a handful of signals while playing: score, combo or speed, health/timer, and pause/mute buttons. Tuck detailed control legends onto the start screen or pause overlay so the gameplay canvas stays completely clear.

## Make Restart Instant

One of the fastest ways to boost replayability is zero-reload restart. Prompt for a clean \`resetGame()\` function that resets timers, enemies, camera position, and score in one frame while preserving the player's personal best in \`localStorage\`.

## Contrast Matters on Small Screens

Ask for subtle translucent backdrops behind text counters, bold tabular numbers for scores and timers, and color-coded cues (for example, amber for boost ready, red for danger) so status is readable at a glance.`,
  },
  {
    id: 'guide-checklist-before-publishing-game',
    slug: 'checklist-before-publishing-your-ai-game',
    title: 'Pre-Launch Checklist Before Publishing Your AI-Built Game',
    excerpt:
      'Run through these quick checks—mobile framing, audio unlock, frame rate, and cover thumbnail—before sharing your build publicly.',
    category: 'Creator Stories',
    tags: ['Publishing', 'Quality', 'Checklist', 'Creators'],
    coverImageAlt: 'Pre-launch checklist before publishing an AI-built game',
    authorName: 'VibeZode Editorial',
    status: 'published',
    readingTimeMinutes: 3,
    seoTitle: 'Pre-Launch Checklist for AI-Built Browser Games',
    metaDescription:
      'Test mobile framing, audio unlock, restart bugs, and performance before publishing your browser game to players.',
    relatedGameIds: [],
    content: `## Test Both Desktop and Phone Viewports

Open your build on a wide laptop window and a narrow phone screen. Confirm that buttons never overlap gameplay, text stays legible, and the canvas fills the viewport cleanly without scrollbars.

## Verify Audio Unlock and Mute

Modern browsers block Web Audio until the first user tap or click. Initialize or resume your \`AudioContext\` inside the Play button click handler, and include a clearly reachable mute toggle.

## Quick 60-Second QA Pass

- Start screen opens cleanly and Play works immediately.
- Controls respond smoothly with zero stuck keys on blur or tab switch.
- Pause, resume, and Game Over restart restore all entities cleanly.
- Cover thumbnail clearly shows the game world and matches the game's actual look.`,
  },
];
