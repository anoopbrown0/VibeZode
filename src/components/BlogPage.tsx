import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, X } from 'lucide-react';
import {
  fetchBlogFeedSummaries,
  formatBlogDate,
  getInstantBlogFeedSummaries,
  pickFallbackBlogCoverImage,
  type BlogPostSummary,
} from '../lib/blog';
import { applyPageMeta } from '../lib/seo';
import { getBlogPostPath, SITE_NAME, SITE_ORIGIN } from '../lib/slug';
import { ToolEmblem } from './AiToolEmblem';

interface BlogPageProps {
  onGoHome: () => void;
  onOpenPost: (slug: string) => void;
  containerStyle?: React.CSSProperties;
}

type TopicFilter =
  | 'All'
  | 'AI Prompts'
  | 'Vibe Coding'
  | 'Web Coding'
  | 'AI Tools'
  | 'AI Agents'
  | 'Tutorials';

const TOPIC_FILTERS: readonly TopicFilter[] = [
  'All',
  'AI Prompts',
  'Vibe Coding',
  'Web Coding',
  'AI Tools',
  'AI Agents',
  'Tutorials',
];

const ALL_ARTICLES_LIST_COUNT = 5;

interface TrendingTickerTool {
  id: string;
  label: string;
  query: string;
}

const TRENDING_TICKER_TOOLS: readonly TrendingTickerTool[] = [
  { id: 'claude', label: 'Claude', query: 'Claude' },
  { id: 'cursor', label: 'Cursor', query: 'Cursor' },
  { id: 'gemini', label: 'Gemini', query: 'Gemini' },
  { id: 'chatgpt', label: 'ChatGPT / Codex', query: 'Codex' },
  { id: 'lovable', label: 'Lovable', query: 'Lovable' },
  { id: 'bolt', label: 'Bolt', query: 'Bolt' },
  { id: 'v0', label: 'v0', query: 'v0' },
  { id: 'windsurf', label: 'Windsurf', query: 'Windsurf' },
  { id: 'replit', label: 'Replit', query: 'Replit' },
  { id: 'grok', label: 'Grok', query: 'Grok' },
];

function matchesTopic(post: BlogPostSummary, topic: TopicFilter): boolean {
  if (topic === 'All') return true;
  if (post.category === topic) return true;
  const hay = `${post.title} ${post.excerpt} ${post.tags.join(' ')} ${post.category}`.toLowerCase();
  if (topic === 'Web Coding') return /\b(web cod|tailwind|react|typescript|css|html|responsive|frontend)\b/.test(hay);
  if (topic === 'AI Tools') return /\b(ai tool|toolkit|cursor|claude code|codex|windsurf|replit|copilot|workflow)\b/.test(hay);
  if (topic === 'AI Agents') return /\b(ai agent|agentic|multi-agent|coding agent|mcp)\b/.test(hay);
  if (topic === 'AI Prompts') return /\b(prompt|prompting|context engineer)\b/.test(hay);
  if (topic === 'Vibe Coding') return /\b(vibe cod|prototyp|spec-first)\b/.test(hay);
  return post.category.toLowerCase() === topic.toLowerCase();
}

function isFocusedAiBlogPost(post: BlogPostSummary): boolean {
  if (!post.sourceName) return true;
  if (post.category === 'AI Games' || post.category === 'Gaming') return true;
  const hay = `${post.title} ${post.excerpt} ${post.tags.join(' ')} ${post.category}`.toLowerCase();
  return /\b(ai|llm|gpt|claude|gemini|openai|anthropic|cursor|codex|copilot|windsurf|replit|agent|agentic|mcp|prompt|prompting|vibe cod|web cod|coding|developer|programming|frontend|react|typescript|javascript|css|tailwind|api|sdk|workflow|tool|model|ide|builder|game|games|gaming|webgl|three\.js)\b/.test(
    hay
  );
}

export function BlogPage({ onGoHome, onOpenPost, containerStyle }: BlogPageProps) {
  const [posts, setPosts] = useState<BlogPostSummary[]>(() =>
    getInstantBlogFeedSummaries(100).items.filter(isFocusedAiBlogPost)
  );
  const [loading, setLoading] = useState(
    () => getInstantBlogFeedSummaries(100).items.filter(isFocusedAiBlogPost).length === 0
  );
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [activeTopic, setActiveTopic] = useState<TopicFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    applyPageMeta({
      title: `Blog – AI Prompting, Web Coding & AI Tools | ${SITE_NAME}`,
      description:
        'Stay updated with practical guides and news on AI prompting, vibe coding, web coding, coding agents, and the latest AI tools.',
      path: '/blog',
      jsonLd: [
        {
          '@type': 'CollectionPage',
          name: `${SITE_NAME} Blog`,
          url: `${SITE_ORIGIN}/blog`,
          description:
            'Stay updated with AI prompting, web coding, vibe coding, and the latest AI tools.',
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
          ],
        },
      ],
    });
  }, []);

  useEffect(() => {
    let active = true;
    void fetchBlogFeedSummaries(100, {
      includeNews: true,
      onUpdate: ({ items }) => {
        if (!active) return;
        setPosts(items.filter(isFocusedAiBlogPost));
        setLoading(false);
      },
    }).then(({ items }) => {
      if (!active) return;
      setPosts(items.filter(isFocusedAiBlogPost));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (!matchesTopic(post, activeTopic)) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, activeTopic, searchQuery]);

  const { cardPosts, listPosts, cardCoverMap } = useMemo(() => {
    const withImg = filtered.filter((p) => Boolean(p.coverImage && !brokenImages[p.id]));
    const withoutImg = filtered.filter((p) => !p.coverImage || Boolean(brokenImages[p.id]));
    const ordered = [...withImg, ...withoutImg];

    const splitIndex =
      ordered.length > ALL_ARTICLES_LIST_COUNT
        ? ordered.length - ALL_ARTICLES_LIST_COUNT
        : ordered.length;
    const cards = ordered.slice(0, splitIndex);
    const list = ordered.slice(splitIndex);

    // Ensure every visible card renders a distinct banner image (no repeated fallbacks or duplicate URLs)
    const usedUrls = new Set<string>();
    const coverMap: Record<string, string> = {};
    for (const post of cards) {
      const candidate =
        post.coverImage && !brokenImages[post.id] ? post.coverImage : '';
      let chosen: string;
      if (candidate && !usedUrls.has(candidate)) {
        chosen = candidate;
      } else {
        chosen = pickFallbackBlogCoverImage(post, usedUrls);
      }
      usedUrls.add(chosen);
      coverMap[post.id] = chosen;
    }

    return {
      cardPosts: cards,
      listPosts: list,
      cardCoverMap: coverMap,
    };
  }, [filtered, brokenImages]);

  const { marqueeItems, marqueeHalfCount } = useMemo(() => {
    const pool = posts.slice(0, 8);
    if (pool.length === 0) return { marqueeItems: [], marqueeHalfCount: 0 };
    const sequence: Array<
      | { kind: 'post'; key: string; post: BlogPostSummary }
      | { kind: 'tool'; key: string; tool: TrendingTickerTool }
    > = [];
    pool.forEach((post, idx) => {
      sequence.push({ kind: 'post', key: `post-${post.id}`, post });
      const tool = TRENDING_TICKER_TOOLS[idx % TRENDING_TICKER_TOOLS.length];
      sequence.push({ kind: 'tool', key: `tool-${tool.id}-${idx}`, tool });
    });
    return {
      marqueeItems: [...sequence, ...sequence],
      marqueeHalfCount: sequence.length,
    };
  }, [posts]);

  const hasActiveFilters =
    activeTopic !== 'All' || searchQuery.trim().length > 0;

  const clearAllFilters = () => {
    setActiveTopic('All');
    setSearchQuery('');
  };

  return (
    <div style={containerStyle} className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 min-h-[70vh]">
      {/* Centered minimal Talkio-style header */}
      <header className="text-center max-w-2xl mx-auto mb-5 sm:mb-6">
        <nav
          aria-label="Breadcrumb"
          className="mb-3 inline-flex items-center gap-1.5 text-[12px] text-[#64748B] dark:text-[#94A3B8]"
        >
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onGoHome();
            }}
            className="inline-flex items-center gap-1 hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3 h-3" aria-hidden="true" />
            <span>Home</span>
          </a>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-[#0A0F1D] dark:text-white">Blog</span>
        </nav>

        <h1 className="font-display text-3xl sm:text-[2.35rem] font-semibold tracking-[-0.03em] leading-tight text-[#0A0F1D] dark:text-white">
          Blog
        </h1>
        <p className="mt-1.5 text-[14.5px] sm:text-[16px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Stay updated with AI prompting, web coding, and the latest AI tools.
        </p>
      </header>

      {/* Single-line slowly moving headline ticker with trending AI tools interleaved */}
      {!loading && marqueeItems.length > 0 && (
        <div
          aria-label="Latest headlines and trending AI tools"
          className="group/ticker mb-6 overflow-hidden rounded-full border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] py-2"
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
                      className="inline-flex items-center gap-2 px-4 text-[12.5px] font-medium text-[#0A0F1D] dark:text-white hover:text-[#1D4ED8] dark:hover:text-[#FBBF24] transition-colors whitespace-nowrap"
                    >
                      <span>{entry.post.title}</span>
                      {(entry.post.sourceName || entry.post.category) && (
                        <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
                          {entry.post.sourceName ?? entry.post.category}
                        </span>
                      )}
                    </a>
                  ) : (
                    <button
                      type="button"
                      tabIndex={isClone ? -1 : undefined}
                      onClick={() => {
                        setActiveTopic('All');
                        setSearchQuery(entry.tool.query);
                      }}
                      className="inline-flex items-center gap-1.5 mx-3 px-2.5 py-0.5 rounded-full border border-[#E2E8F0] dark:border-white/25 bg-white dark:bg-[#1E293B] text-[11.5px] font-semibold text-[#0A0F1D] dark:text-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] dark:shadow-none hover:border-[#38BDF8] hover:text-[#1D4ED8] dark:hover:text-[#7DD3FC] transition-colors whitespace-nowrap"
                    >
                      <ToolEmblem id={entry.tool.id} colorMode="brand" className="w-3.5 h-3.5 shrink-0" />
                      <span>{entry.tool.label}</span>
                    </button>
                  )}
                  <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155] text-xs select-none">
                    •
                  </span>
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Clean full-width toolbar: Categories + Search */}
      <div className="mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter articles by category"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:flex-wrap"
        >
          {TOPIC_FILTERS.map((topic) => {
            const active = activeTopic === topic;
            return (
              <button
                key={`cat-${topic}`}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTopic(topic)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16]'
                    : 'bg-[#F1F5F9] dark:bg-white/[0.06] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#E2E8F0] dark:hover:bg-white/[0.12]'
                }`}
              >
                {topic}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2.5 text-[12px] text-[#64748B] dark:text-[#94A3B8] shrink-0 whitespace-nowrap">
            <span className="tabular-nums font-medium">
              {filtered.length} {filtered.length === 1 ? 'article' : 'articles'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="font-semibold text-[#1D4ED8] dark:text-[#7DD3FC] hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="relative w-full md:w-56">
            <Search
              className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search articles..."
              aria-label="Search blog articles"
              className="w-full h-8 pl-8 pr-7 rounded-full border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-[#0B1221] text-[12.5px] text-[#0A0F1D] dark:text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear blog search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[#64748B] hover:text-[#0A0F1D] dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Full-width 4-column Talkio-style card grid on desktop */}
      <div>

          {/* 4-column Talkio-style card grid on desktop */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                <div
                  key={i}
                  className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0B1221]"
                >
                  <div className="h-[135px] bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
                  <div className="p-3 space-y-2">
                    <div className="h-3.5 w-5/6 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
                    <div className="h-2.5 w-1/2 rounded bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] px-6 py-12 text-center space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#0A0F1D] dark:text-white">
                No matching articles
              </h2>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8]">
                Try another category or clear your search.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-1 px-4 py-2 rounded-full bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[12.5px] font-semibold"
              >
                Show all articles
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                {cardPosts.map((post, idx) => {
                  const href = getBlogPostPath(post.slug);
                  const imgSrc =
                    cardCoverMap[post.id] || pickFallbackBlogCoverImage(post);
                  return (
                    <a
                      key={post.id}
                      href={href}
                      onClick={(e) => {
                        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                        e.preventDefault();
                        onOpenPost(post.slug);
                      }}
                      className="group flex flex-col gap-3 rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      <div className="w-full aspect-[16/10] rounded-2xl border border-[#E2E8F0]/80 dark:border-white/[0.08] bg-[#0F172A] overflow-hidden">
                        <img
                          src={imgSrc}
                          alt={post.coverImageAlt || post.title}
                          width={640}
                          height={400}
                          loading={idx < 4 ? 'eager' : 'lazy'}
                          fetchPriority={idx === 0 ? 'high' : undefined}
                          decoding="async"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenImages((prev) => (prev[post.id] ? prev : { ...prev, [post.id]: true }))
                          }
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      </div>

                      <div className="px-0.5 flex flex-col gap-1 flex-1">
                        <h2 className="font-display text-[14px] font-semibold leading-[1.35] tracking-[-0.015em] text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#7DD3FC] transition-colors line-clamp-2">
                          {post.title}
                        </h2>
                        <div className="flex items-center gap-1.5 text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                          <span className="truncate">{post.sourceName ?? post.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap shrink-0">
                            {post.publishedAt && post.sourceName
                              ? formatBlogDate(post.publishedAt)
                              : `${post.readingTimeMinutes} min`}
                          </span>
                        </div>
                      </div>
                    </a>
                  );
                })}
              </div>

              {/* Minimal All Articles index capped at 5 articles */}
              {listPosts.length > 0 && (
                <section
                  aria-label="All articles"
                  className="mt-10 pt-7 border-t border-[#E2E8F0] dark:border-white/[0.1]"
                >
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="font-display text-base font-semibold tracking-[-0.02em] text-[#0A0F1D] dark:text-white">
                      All Articles
                    </h2>
                    <span className="text-[12px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                      {listPosts.length}
                    </span>
                  </div>

                  <ul className="divide-y divide-[#E2E8F0]/80 dark:divide-white/[0.08]">
                    {listPosts.map((post) => {
                      const href = getBlogPostPath(post.slug);
                      return (
                        <li key={post.id}>
                          <a
                            href={href}
                            onClick={(e) => {
                              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                              e.preventDefault();
                              onOpenPost(post.slug);
                            }}
                            className="group py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
                          >
                            <span className="font-display text-[14px] sm:text-[14.5px] font-medium leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#7DD3FC] transition-colors">
                              {post.title}
                            </span>
                            <span className="flex items-center gap-2 text-[11.5px] text-[#64748B] dark:text-[#94A3B8] shrink-0 whitespace-nowrap">
                              <span>{post.sourceName ?? post.category}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {post.publishedAt && post.sourceName
                                  ? formatBlogDate(post.publishedAt)
                                  : `${post.readingTimeMinutes} min`}
                              </span>
                              <ArrowRight
                                className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all hidden sm:inline"
                                aria-hidden="true"
                              />
                            </span>
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </>
          )}
      </div>
    </div>
  );
}
