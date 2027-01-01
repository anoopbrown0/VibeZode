import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, RefreshCw } from 'lucide-react';
import {
  fetchBlogFeedSummaries,
  formatBlogDate,
  getInstantBlogFeedSummaries,
  pickFallbackBlogCoverImage,
  type BlogPostSummary,
} from '../lib/blog';
import { getBlogPostPath } from '../lib/slug';
import { ToolEmblem } from './AiToolEmblem';
import { SECTION_CONTAINER_CLASS, SECTION_HEADING_CLASS } from './SectionLayout';

export type BlogHomeTopic = 'all' | 'games' | 'apps';

interface BlogHomeSectionProps {
  onOpenBlog: () => void;
  onOpenPost: (slug: string) => void;
  containerStyle?: React.CSSProperties;
  limit?: number;
  heading?: string;
  topic?: BlogHomeTopic;
  showEmpty?: boolean;
}

interface TrendingTickerTool {
  id: string;
  label: string;
}

const TRENDING_TICKER_TOOLS: readonly TrendingTickerTool[] = [
  { id: 'claude', label: 'Claude' },
  { id: 'cursor', label: 'Cursor' },
  { id: 'gemini', label: 'Gemini' },
  { id: 'chatgpt', label: 'ChatGPT / Codex' },
  { id: 'lovable', label: 'Lovable' },
  { id: 'bolt', label: 'Bolt' },
  { id: 'v0', label: 'v0' },
  { id: 'windsurf', label: 'Windsurf' },
  { id: 'replit', label: 'Replit' },
  { id: 'grok', label: 'Grok' },
];

const AUTO_REFRESH_MS = 30 * 60 * 1000;
const FEED_POOL_LIMIT = 60;

const GAME_NEWS_RE =
  /\b(game|games|gaming|gamer|gameplay|gamedev|arcade|shooter|rpg|3d|phaser|unity|godot|three\.js|webgl|canvas|multiplayer|console|steam|nintendo|playstation|xbox|ai game|indian game|marvel|esport|indie)\b/i;

const APP_NEWS_RE =
  /\b(app|apps|web app|saas|frontend|dashboard|react|tailwind|typescript|javascript|css|html|ui|ux|web cod|builder|vibe cod|tool|tools|workflow|agent|agentic|mcp|api|sdk|ide|cursor|claude|gemini|chatgpt|codex|lovable|bolt|v0|windsurf|replit|copilot|productivity|prompt|prompting)\b/i;

function selectStoriesForTopic(
  items: BlogPostSummary[],
  topic: BlogHomeTopic,
  limit: number
): BlogPostSummary[] {
  if (topic === 'all' || items.length === 0) return items.slice(0, limit);
  const matcher = topic === 'games' ? GAME_NEWS_RE : APP_NEWS_RE;
  const matched: BlogPostSummary[] = [];
  const rest: BlogPostSummary[] = [];
  for (const item of items) {
    const hay = `${item.title} ${item.excerpt} ${item.category} ${item.tags.join(' ')}`;
    if (matcher.test(hay)) {
      matched.push(item);
    } else {
      rest.push(item);
    }
  }
  const combined = [...matched, ...rest];
  return combined.slice(0, limit);
}

export function BlogHomeSection({
  onOpenBlog,
  onOpenPost,
  containerStyle,
  limit = 4,
  heading = 'Latest Stories',
  topic = 'all',
  showEmpty = false,
}: BlogHomeSectionProps) {
  const [pool, setPool] = useState<BlogPostSummary[]>(
    () => getInstantBlogFeedSummaries(FEED_POOL_LIMIT).items
  );
  const [liveCount, setLiveCount] = useState(
    () => getInstantBlogFeedSummaries(FEED_POOL_LIMIT).liveCount
  );
  const [loaded, setLoaded] = useState(
    () => getInstantBlogFeedSummaries(FEED_POOL_LIMIT).items.length > 0
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);

  const loadFeed = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    try {
      const result = await fetchBlogFeedSummaries(FEED_POOL_LIMIT, {
        includeNews: true,
        forceRefresh,
        onUpdate: (partial) => {
          setPool(partial.items);
          setLiveCount(partial.liveCount);
          setLoaded(true);
        },
      });
      setPool(result.items);
      setLiveCount(result.liveCount);
      setLoaded(true);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(false);
    const timer = window.setInterval(() => {
      void loadFeed(false);
    }, AUTO_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [loadFeed]);

  const stories = useMemo(() => selectStoriesForTopic(pool, topic, limit), [pool, topic, limit]);
  const tickerStories = useMemo(
    () => selectStoriesForTopic(pool, topic, Math.max(limit, 8)),
    [pool, topic, limit]
  );

  const { marqueeItems, marqueeHalfCount } = useMemo(() => {
    if (tickerStories.length === 0) return { marqueeItems: [], marqueeHalfCount: 0 };
    const sequence: Array<
      | { kind: 'post'; key: string; post: BlogPostSummary }
      | { kind: 'tool'; key: string; tool: TrendingTickerTool }
    > = [];
    tickerStories.forEach((post, idx) => {
      sequence.push({ kind: 'post', key: `post-${post.id}`, post });
      const tool = TRENDING_TICKER_TOOLS[idx % TRENDING_TICKER_TOOLS.length];
      sequence.push({ kind: 'tool', key: `tool-${tool.id}-${idx}`, tool });
    });
    return {
      marqueeItems: [...sequence, ...sequence],
      marqueeHalfCount: sequence.length,
    };
  }, [tickerStories]);

  if (!loaded || (!showEmpty && stories.length === 0)) {
    return null;
  }

  const isExpanded = limit > 4;

  return (
    <section
      id={isExpanded ? 'showcase-blog' : 'latest-stories'}
      aria-labelledby={isExpanded ? 'showcase-blog-heading' : 'latest-stories-heading'}
      className="py-10 sm:py-12 border-t border-[#E2E8F0]/80 dark:border-white/[0.08]"
    >
      <div style={containerStyle} className={SECTION_CONTAINER_CLASS}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <h2
              id={isExpanded ? 'showcase-blog-heading' : 'latest-stories-heading'}
              className={SECTION_HEADING_CLASS}
            >
              {heading}
            </h2>
            {isExpanded && (
              <span className="text-[12px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                {liveCount > 0
                  ? `Auto-updated · ${liveCount} live AI & gaming stories`
                  : 'AI prompting, gaming & vibe coding'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {isExpanded && (
              <button
                type="button"
                onClick={() => void loadFeed(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#0A0F1D] dark:hover:text-white transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{refreshing ? 'Updating...' : 'Refresh'}</span>
              </button>
            )}
            <a
              href="/blog"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenBlog();
              }}
              className="inline-flex items-center gap-1.5 text-[12.5px] sm:text-[13px] font-semibold text-[#0A0F1D] dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#FBBF24] transition-colors whitespace-nowrap"
            >
              <span>View All Articles</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Slowly moving single-line headline ticker with high-contrast trending AI tool logos */}
        {marqueeItems.length > 0 && (
          <div
            aria-label={
              topic === 'games'
                ? 'Latest game headlines and AI tools'
                : topic === 'apps'
                  ? 'Latest app headlines and AI tools'
                  : 'Latest blog headlines and AI tools'
            }
            className="group/ticker mb-5 overflow-hidden rounded-full border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] py-2"
          >
            <div className="animate-headline-marquee-slow items-center whitespace-nowrap motion-reduce:overflow-x-auto motion-reduce:no-scrollbar motion-reduce:w-full">
              {marqueeItems.map((entry, idx) => {
                const isClone = idx >= marqueeHalfCount;
                return (
                  <span
                    key={`${entry.key}-${idx}`}
                    aria-hidden={isClone ? true : undefined}
                    className="inline-flex items-center shrink-0"
                  >
                    {entry.kind === 'post' ? (
                      <a
                        href={getBlogPostPath(entry.post.slug)}
                        tabIndex={isClone ? -1 : undefined}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onOpenPost(entry.post.slug);
                        }}
                        className="inline-flex items-center gap-2 px-4 text-[12.5px] font-semibold text-[#0A0F1D] dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#FBBF24] transition-colors whitespace-nowrap"
                      >
                        <span>{entry.post.title}</span>
                        {(entry.post.sourceName || entry.post.category) && (
                          <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            {entry.post.sourceName ?? entry.post.category}
                          </span>
                        )}
                      </a>
                    ) : (
                      <a
                        href="/blog"
                        tabIndex={isClone ? -1 : undefined}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onOpenBlog();
                        }}
                        className="inline-flex items-center gap-1.5 mx-3 px-2.5 py-0.5 rounded-full border border-[#E2E8F0] dark:border-white/25 bg-white dark:bg-[#1E293B] text-[11.5px] font-semibold text-[#0A0F1D] dark:text-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none hover:border-[#38BDF8] hover:text-[#1D4ED8] dark:hover:text-[#7DD3FC] transition-colors whitespace-nowrap"
                      >
                        <ToolEmblem id={entry.tool.id} colorMode="brand" className="w-3.5 h-3.5 shrink-0" />
                        <span>{entry.tool.label}</span>
                      </a>
                    )}
                    <span
                      aria-hidden="true"
                      className="text-[#CBD5E1] dark:text-[#334155] text-xs select-none"
                    >
                      •
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {stories.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] px-6 py-10 text-center">
            <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              No blog articles available yet.
            </p>
          </div>
        ) : (
          <div
            className={
              isExpanded
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4'
                : 'flex gap-3.5 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-4 md:overflow-visible md:pb-0'
            }
          >
            {(() => {
              const usedCovers = new Set<string>();
              return stories.map((post) => {
                const href = getBlogPostPath(post.slug);
                const candidate =
                  post.coverImage && !brokenImages[post.id] ? post.coverImage : '';
                const imgSrc =
                  candidate && !usedCovers.has(candidate)
                    ? candidate
                    : pickFallbackBlogCoverImage(post, usedCovers);
                usedCovers.add(imgSrc);
              return (
                <article
                  key={post.id}
                  className={
                    isExpanded
                      ? 'group rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden hover:border-[#94A3B8] dark:hover:border-white/[0.25] transition-colors'
                      : 'group snap-start shrink-0 w-[72vw] max-w-[270px] md:w-auto md:max-w-none rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden hover:border-[#94A3B8] dark:hover:border-white/[0.25] transition-colors'
                  }
                >
                  <a
                    href={href}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      onOpenPost(post.slug);
                    }}
                    className="flex flex-col h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-2xl"
                  >
                    <div className="w-full h-[132px] bg-[#0F172A] overflow-hidden">
                      <img
                        src={imgSrc}
                        alt={post.coverImageAlt || post.title}
                        width={600}
                        height={400}
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) =>
                            prev[post.id] ? prev : { ...prev, [post.id]: true }
                          )
                        }
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="px-3 pt-2.5 pb-3 flex flex-col gap-1.5 flex-1">
                      <h3 className="font-display text-[13.5px] font-semibold tracking-[-0.015em] leading-[1.35] text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#7DD3FC] transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      <div className="mt-auto pt-0.5 flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                        <span className="truncate font-medium">
                          {post.sourceName ?? post.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
                          <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                          {post.publishedAt && post.sourceName
                            ? formatBlogDate(post.publishedAt)
                            : `${post.readingTimeMinutes} min read`}
                        </span>
                      </div>
                    </div>
                  </a>
                </article>
              );
            });
            })()}
          </div>
        )}
      </div>
    </section>
  );
}
