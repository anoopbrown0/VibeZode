import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Clock, Flame, Search, X } from 'lucide-react';
import {
  BLOG_CATEGORIES,
  fetchBlogFeedSummaries,
  formatBlogDate,
  getInstantBlogFeedSummaries,
  type BlogCategory,
  type BlogPostSummary,
} from '../lib/blog';
import { applyPageMeta } from '../lib/seo';
import { getBlogPostPath, SITE_NAME, SITE_ORIGIN } from '../lib/slug';
import { SECTION_CONTAINER_CLASS } from './SectionLayout';

interface BlogPageProps {
  onGoHome: () => void;
  onOpenPost: (slug: string) => void;
  containerStyle?: React.CSSProperties;
}

const POSTS_PER_PAGE = 12;

export function BlogPage({ onGoHome, onOpenPost, containerStyle }: BlogPageProps) {
  const [posts, setPosts] = useState<BlogPostSummary[]>(() => getInstantBlogFeedSummaries(100).items);
  const [loading, setLoading] = useState(() => getInstantBlogFeedSummaries(100).items.length === 0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [activeCategory, setActiveCategory] = useState<'All' | BlogCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const p = Number(new URLSearchParams(window.location.search).get('page') || '1');
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
  });
  const [tickerIndex, setTickerIndex] = useState(0);
  const [tickerPaused, setTickerPaused] = useState(false);

  useEffect(() => {
    applyPageMeta({
      title: `Blog – Gaming, AI Games & Vibe Coding | ${SITE_NAME}`,
      description:
        'Explore tutorials, AI game guides, vibe coding stories, trending browser games and creative prompts on the VibeZode blog.',
      path: page > 1 ? `/blog?page=${page}` : '/blog',
      jsonLd: [
        {
          '@type': 'CollectionPage',
          name: `${SITE_NAME} Blog`,
          url: `${SITE_ORIGIN}/blog`,
          description:
            'Guides, creator stories, AI prompts, and tutorials for instant browser games and vibe coding.',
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
  }, [page]);

  useEffect(() => {
    let active = true;
    void fetchBlogFeedSummaries(100, {
      includeNews: true,
      onUpdate: ({ items }) => {
        if (!active) return;
        setPosts(items);
        setLoading(false);
      },
    }).then(({ items }) => {
      if (!active) return;
      setPosts(items);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (activeCategory !== 'All' && post.category !== activeCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, activeCategory, searchQuery]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    map.set('All', posts.length);
    for (const p of posts) {
      map.set(p.category, (map.get(p.category) ?? 0) + 1);
    }
    return map;
  }, [posts]);

  const trendingPosts = useMemo(() => {
    const liveNews = posts.filter((p) => Boolean(p.sourceName));
    const rest = posts.filter((p) => !p.sourceName);
    return [...liveNews, ...rest].slice(0, 6);
  }, [posts]);

  const showBanner = activeCategory === 'All' && !searchQuery.trim() && page === 1 && posts.length > 0;

  const featuredPost = useMemo(() => {
    if (!showBanner) return null;
    return trendingPosts.find((p) => Boolean(p.coverImage)) ?? trendingPosts[0] ?? null;
  }, [showBanner, trendingPosts]);

  const secondaryTrending = useMemo(() => {
    if (!featuredPost) return [];
    return trendingPosts.filter((p) => p.id !== featuredPost.id).slice(0, 3);
  }, [featuredPost, trendingPosts]);

  useEffect(() => {
    if (trendingPosts.length <= 1 || tickerPaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = window.setInterval(() => {
      setTickerIndex((prev) => (prev + 1) % trendingPosts.length);
    }, 5000);
    return () => window.clearInterval(id);
  }, [trendingPosts.length, tickerPaused]);

  const activeTickerIndex = trendingPosts.length > 0 ? tickerIndex % trendingPosts.length : 0;
  const activeTickerPost = trendingPosts[activeTickerIndex] ?? null;

  const gridPool = useMemo(() => {
    if (featuredPost && showBanner) {
      return filtered.filter((p) => p.id !== featuredPost.id);
    }
    return filtered;
  }, [filtered, featuredPost, showBanner]);

  const totalPages = Math.max(1, Math.ceil(gridPool.length / POSTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = gridPool.slice(
    (safePage - 1) * POSTS_PER_PAGE,
    safePage * POSTS_PER_PAGE
  );

  const changePage = (nextPage: number) => {
    const target = Math.max(1, Math.min(totalPages, nextPage));
    setPage(target);
    if (typeof window !== 'undefined') {
      const url = target > 1 ? `/blog?page=${target}` : '/blog';
      window.history.pushState({}, '', url);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <div style={containerStyle} className={`${SECTION_CONTAINER_CLASS} py-10 sm:py-14 min-h-[70vh]`}>
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
        <a
          href="/"
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            onGoHome();
          }}
          className="inline-flex items-center gap-1 hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Home</span>
        </a>
        <span aria-hidden="true">/</span>
        <span className="font-semibold text-[#0A0F1D] dark:text-white">Blog</span>
      </nav>

      {/* Trending News Headline Bar */}
      {!loading && activeTickerPost && (
        <div
          aria-label="Trending news headline"
          onMouseEnter={() => setTickerPaused(true)}
          onMouseLeave={() => setTickerPaused(false)}
          onFocus={() => setTickerPaused(true)}
          onBlur={() => setTickerPaused(false)}
          className="mb-5 flex items-center gap-2.5 sm:gap-3 rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] px-3 py-2 sm:px-3.5"
        >
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] text-[10.5px] font-bold uppercase tracking-[0.08em] shrink-0">
            <Flame className="w-3 h-3" aria-hidden="true" />
            <span>Trending</span>
          </span>
          <a
            key={activeTickerPost.id}
            href={getBlogPostPath(activeTickerPost.slug)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenPost(activeTickerPost.slug);
            }}
            className="min-w-0 flex-1 flex items-center gap-2 group focus:outline-none focus-visible:underline"
          >
            <span className="truncate text-[12.5px] sm:text-[13px] font-semibold text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors">
              {activeTickerPost.title}
            </span>
            <span className="hidden md:inline-block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] shrink-0 whitespace-nowrap">
              {activeTickerPost.sourceName ?? activeTickerPost.category}
              {activeTickerPost.publishedAt ? ` · ${formatBlogDate(activeTickerPost.publishedAt)}` : ''}
            </span>
          </a>
          {trendingPosts.length > 1 && (
            <div className="flex items-center gap-1 shrink-0">
              <span className="hidden sm:inline text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums pr-1">
                {activeTickerIndex + 1}/{trendingPosts.length}
              </span>
              <button
                type="button"
                aria-label="Previous trending story"
                onClick={() =>
                  setTickerIndex((prev) => (prev - 1 + trendingPosts.length) % trendingPosts.length)
                }
                className="p-1 rounded-md text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#E2E8F0]/70 dark:hover:bg-white/[0.08] transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next trending story"
                onClick={() => setTickerIndex((prev) => (prev + 1) % trendingPosts.length)}
                className="p-1 rounded-md text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#E2E8F0]/70 dark:hover:bg-white/[0.08] transition-colors"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      )}

      <header className="mb-6 sm:mb-7 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0A0F1D] dark:text-white">
          VibeZode Blog
        </h1>
        <p className="mt-2 text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Stories, tutorials, and practical notes on browser games, AI prompts, Indian games, and building faster with vibe coding.
        </p>
      </header>

      {/* Featured Trending Banner */}
      {!loading && featuredPost && showBanner && (
        <section
          aria-label="Featured trending story"
          className="mb-7 sm:mb-8 grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)] gap-4 items-stretch"
        >
          <a
            href={getBlogPostPath(featuredPost.slug)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenPost(featuredPost.slug);
            }}
            className="group relative flex flex-col justify-end overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-white/[0.12] bg-[#090D16] min-h-[240px] sm:min-h-[270px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            {featuredPost.coverImage && !brokenImages[featuredPost.id] ? (
              <img
                src={featuredPost.coverImage}
                alt={featuredPost.coverImageAlt || featuredPost.title}
                width={960}
                height={540}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenImages((prev) => (prev[featuredPost.id] ? prev : { ...prev, [featuredPost.id]: true }))
                }
                className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#020B24]" />
            )}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#050811]/95 via-[#050811]/65 to-[#050811]/15"
            />
            <div className="relative z-10 p-5 sm:p-6 flex flex-col gap-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] font-semibold">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FBBF24] text-[#090D16] uppercase tracking-[0.06em] font-bold">
                  <Flame className="w-3 h-3" aria-hidden="true" />
                  <span>Top Story</span>
                </span>
                <span className="text-[#7DD3FC]">
                  {featuredPost.category}
                  {featuredPost.sourceName ? ` · ${featuredPost.sourceName}` : ''}
                </span>
                <span className="inline-flex items-center gap-1 text-white/75 font-medium">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  {featuredPost.publishedAt
                    ? formatBlogDate(featuredPost.publishedAt)
                    : `${featuredPost.readingTimeMinutes} min read`}
                </span>
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-[-0.025em] leading-tight text-white group-hover:text-[#FBBF24] transition-colors line-clamp-2">
                {featuredPost.title}
              </h2>
              {featuredPost.excerpt && (
                <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-white/80 line-clamp-2">
                  {featuredPost.excerpt}
                </p>
              )}
              <span className="mt-1 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-[#FBBF24] group-hover:gap-2 transition-all">
                <span>Read headline</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>
          </a>

          {secondaryTrending.length > 0 && (
            <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-white/[0.08]">
                <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold uppercase tracking-[0.09em] text-[#0A0F1D] dark:text-white">
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B]" aria-hidden="true" />
                  <span>Trending Headlines</span>
                </span>
                <span className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  Latest news
                </span>
              </div>
              <div className="flex flex-col divide-y divide-[#E2E8F0]/80 dark:divide-white/[0.06] flex-1 justify-center">
                {secondaryTrending.map((item, idx) => (
                  <a
                    key={item.id}
                    href={getBlogPostPath(item.slug)}
                    onClick={(e) => {
                      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                      e.preventDefault();
                      onOpenPost(item.slug);
                    }}
                    className="group py-2.5 first:pt-2 last:pb-1 flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-lg"
                  >
                    <span className="font-display text-[13px] font-extrabold text-[#94A3B8] dark:text-[#64748B] tabular-nums pt-0.5 shrink-0">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#7DD3FC] truncate">
                          {item.sourceName ?? item.category}
                        </span>
                        {item.publishedAt && (
                          <span className="whitespace-nowrap shrink-0">
                            · {formatBlogDate(item.publishedAt)}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display text-[13px] font-bold leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Two-column layout: Categories on the left + Compact blog cards on the right */}
      <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
        {/* Left Categories Sidebar (Desktop lg+) */}
        <aside
          aria-label="Blog categories"
          className="hidden lg:flex flex-col gap-1 lg:sticky lg:top-20 pr-4 border-r border-[#E2E8F0] dark:border-white/[0.08]"
        >
          <h2 className="px-2.5 pb-1.5 text-[11.5px] font-bold uppercase tracking-[0.1em] text-[#64748B] dark:text-[#94A3B8]">
            Categories
          </h2>
          {(['All', ...BLOG_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            const count = categoryCounts.get(cat) ?? 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setPage(1);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-[12.5px] transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] font-semibold'
                    : 'text-[#334155] dark:text-[#CBD5E1] hover:bg-[#F1F5F9] dark:hover:bg-white/[0.06] font-medium'
                }`}
              >
                <span className="truncate">{cat}</span>
                <span
                  className={`text-[11px] tabular-nums shrink-0 ${
                    active ? 'opacity-75' : 'text-[#64748B] dark:text-[#94A3B8]'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </aside>

        {/* Right Column: Search + mobile categories + compact grid */}
        <div className="min-w-0">
          <div className="mb-5 space-y-3">
            <div className="relative max-w-sm">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Search articles..."
                aria-label="Search blog articles"
                className="w-full h-9 pl-9 pr-8 rounded-lg border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-[#0B1221] text-[13px] text-[#0A0F1D] dark:text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setPage(1);
                  }}
                  aria-label="Clear blog search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0A0F1D] dark:hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Mobile horizontal category strip */}
            <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['All', ...BLOG_CATEGORIES] as const).map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={`mob-${cat}`}
                    type="button"
                    onClick={() => {
                      setActiveCategory(cat);
                      setPage(1);
                    }}
                    className={`px-3 py-1 rounded-full text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16]'
                        : 'bg-[#F1F5F9] dark:bg-white/[0.06] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#E2E8F0] dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="rounded-xl border border-[#E2E8F0] dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0B1221]"
                >
                  <div className="aspect-[16/9] bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
                  <div className="p-3 space-y-2">
                    <div className="h-2.5 w-20 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
                    <div className="h-4 w-4/5 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
                    <div className="h-3 w-full rounded bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : pageItems.length === 0 ? (
            <div className="rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] px-6 py-12 text-center space-y-3">
              <h2 className="font-display text-lg font-bold text-[#0A0F1D] dark:text-white">
                {posts.length === 0 ? 'No articles published yet' : 'No matching articles'}
              </h2>
              <p className="text-[13px] text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
                {posts.length === 0
                  ? 'New guides, creator stories, and AI game tutorials will appear here as soon as they are published.'
                  : 'Try a different category or clear your search query.'}
              </p>
              {posts.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveCategory('All');
                    setSearchQuery('');
                    setPage(1);
                  }}
                  className="mt-2 px-4 py-2 rounded-full bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[12.5px] font-bold"
                >
                  Show all articles
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
                {pageItems.map((post) => {
                  const href = getBlogPostPath(post.slug);
                  return (
                    <article
                      key={post.id}
                      className="group flex flex-col rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]"
                    >
                      <a
                        href={href}
                        onClick={(e) => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                          e.preventDefault();
                          onOpenPost(post.slug);
                        }}
                        className="flex flex-col h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] rounded-xl"
                      >
                        <div className="aspect-[16/9] w-full bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
                          {post.coverImage && !brokenImages[post.id] ? (
                            <img
                              src={post.coverImage}
                              alt={post.coverImageAlt || post.title}
                              width={480}
                              height={270}
                              loading="lazy"
                              decoding="async"
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImages((prev) => (prev[post.id] ? prev : { ...prev, [post.id]: true }))
                              }
                              className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#020B24] flex flex-col items-center justify-center gap-0.5 px-3 text-center">
                              <span className="font-display text-xs font-bold text-white/90">
                                {post.category}
                              </span>
                              <span className="text-[10px] font-medium text-[#7DD3FC]">
                                {post.sourceName ?? post.authorName}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex flex-col gap-1.5 flex-1">
                          <div className="flex items-center justify-between gap-2 text-[10.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                            <span className="font-semibold text-[#1D4ED8] dark:text-[#7DD3FC] truncate">
                              {post.category}
                            </span>
                            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                              <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                              {post.readingTimeMinutes} min
                            </span>
                          </div>
                          <h2 className="font-display text-[13.5px] sm:text-[14px] font-bold tracking-[-0.015em] leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors line-clamp-2">
                            {post.title}
                          </h2>
                          <p className="text-[12px] leading-snug text-[#475569] dark:text-[#94A3B8] line-clamp-2 flex-1">
                            {post.excerpt}
                          </p>
                          <div className="pt-1.5 flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#94A3B8] border-t border-[#E2E8F0]/70 dark:border-white/[0.06]">
                            <span className="truncate font-medium">{post.authorName}</span>
                            {post.publishedAt && (
                              <time dateTime={post.publishedAt} className="whitespace-nowrap">
                                {formatBlogDate(post.publishedAt)}
                              </time>
                            )}
                          </div>
                        </div>
                      </a>
                    </article>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <nav aria-label="Blog pagination" className="mt-8 flex items-center justify-center gap-2">
                  <a
                    href={safePage > 2 ? `/blog?page=${safePage - 1}` : '/blog'}
                    aria-disabled={safePage === 1}
                    onClick={(e) => {
                      e.preventDefault();
                      if (safePage > 1) changePage(safePage - 1);
                    }}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors ${
                      safePage === 1
                        ? 'opacity-40 pointer-events-none border-[#E2E8F0] dark:border-white/10'
                        : 'border-[#E2E8F0] dark:border-white/15 hover:bg-[#F1F5F9] dark:hover:bg-white/10'
                    }`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Previous</span>
                  </a>
                  <span className="px-3 text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    Page {safePage} of {totalPages}
                  </span>
                  <a
                    href={`/blog?page=${Math.min(totalPages, safePage + 1)}`}
                    aria-disabled={safePage === totalPages}
                    onClick={(e) => {
                      e.preventDefault();
                      if (safePage < totalPages) changePage(safePage + 1);
                    }}
                    className={`inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors ${
                      safePage === totalPages
                        ? 'opacity-40 pointer-events-none border-[#E2E8F0] dark:border-white/10'
                        : 'border-[#E2E8F0] dark:border-white/15 hover:bg-[#F1F5F9] dark:hover:bg-white/10'
                    }`}
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </nav>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
