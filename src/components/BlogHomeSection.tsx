import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Clock, Flame, RefreshCw } from 'lucide-react';
import {
  fetchBlogFeedSummaries,
  formatBlogDate,
  getInstantBlogFeedSummaries,
  type BlogPostSummary,
} from '../lib/blog';
import { getBlogPostPath } from '../lib/slug';
import { SECTION_CONTAINER_CLASS, SECTION_HEADING_CLASS } from './SectionLayout';

interface BlogHomeSectionProps {
  onOpenBlog: () => void;
  onOpenPost: (slug: string) => void;
  containerStyle?: React.CSSProperties;
  limit?: number;
  heading?: string;
  showEmpty?: boolean;
}

const AUTO_REFRESH_MS = 30 * 60 * 1000;

export function BlogHomeSection({
  onOpenBlog,
  onOpenPost,
  containerStyle,
  limit = 3,
  heading = 'Latest Stories',
  showEmpty = false,
}: BlogHomeSectionProps) {
  const [stories, setStories] = useState<BlogPostSummary[]>(() => getInstantBlogFeedSummaries(limit).items);
  const [liveCount, setLiveCount] = useState(() => getInstantBlogFeedSummaries(limit).liveCount);
  const [loaded, setLoaded] = useState(() => getInstantBlogFeedSummaries(limit).items.length > 0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [headlinePaused, setHeadlinePaused] = useState(false);

  const loadFeed = useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setRefreshing(true);
      try {
        const result = await fetchBlogFeedSummaries(limit, {
          includeNews: true,
          forceRefresh,
          onUpdate: (partial) => {
            setStories(partial.items);
            setLiveCount(partial.liveCount);
            setLoaded(true);
          },
        });
        setStories(result.items);
        setLiveCount(result.liveCount);
        setLoaded(true);
      } finally {
        setRefreshing(false);
      }
    },
    [limit]
  );

  useEffect(() => {
    void loadFeed(false);
    const timer = window.setInterval(() => {
      void loadFeed(false);
    }, AUTO_REFRESH_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [loadFeed]);

  useEffect(() => {
    if (stories.length <= 1 || headlinePaused) return;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setHeadlineIndex((prev) => (prev + 1) % stories.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [stories.length, headlinePaused]);

  if (!loaded || (!showEmpty && stories.length === 0)) {
    return null;
  }

  const isExpanded = limit > 3;
  const activeHeadlineIdx = stories.length > 0 ? headlineIndex % stories.length : 0;
  const activeHeadline = stories[activeHeadlineIdx] ?? null;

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
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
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

        {activeHeadline && (
          <div
            aria-label="Trending blog headline"
            onMouseEnter={() => setHeadlinePaused(true)}
            onMouseLeave={() => setHeadlinePaused(false)}
            onFocus={() => setHeadlinePaused(true)}
            onBlur={() => setHeadlinePaused(false)}
            className="mb-4 flex items-center gap-2.5 rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] px-3 py-2"
          >
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-[#F59E0B]/15 text-[#B45309] dark:text-[#FBBF24] text-[10.5px] font-bold uppercase tracking-[0.08em] shrink-0">
              <Flame className="w-3 h-3" aria-hidden="true" />
              <span>Trending</span>
            </span>
            <a
              key={activeHeadline.id}
              href={getBlogPostPath(activeHeadline.slug)}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                onOpenPost(activeHeadline.slug);
              }}
              className="min-w-0 flex-1 flex items-center gap-2 group focus:outline-none focus-visible:underline"
            >
              <span className="truncate text-[12.5px] font-semibold text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors">
                {activeHeadline.title}
              </span>
              <span className="hidden md:inline-block text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] shrink-0 whitespace-nowrap">
                {activeHeadline.sourceName ?? activeHeadline.category}
              </span>
            </a>
            {stories.length > 1 && (
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  aria-label="Previous trending story"
                  onClick={() =>
                    setHeadlineIndex((prev) => (prev - 1 + stories.length) % stories.length)
                  }
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#E2E8F0]/70 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Next trending story"
                  onClick={() => setHeadlineIndex((prev) => (prev + 1) % stories.length)}
                  className="p-1 rounded-md text-[#64748B] hover:text-[#0A0F1D] dark:text-[#94A3B8] dark:hover:text-white hover:bg-[#E2E8F0]/70 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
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
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5'
                : 'flex gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-2 md:grid md:grid-cols-3 md:gap-5 md:overflow-visible md:pb-0'
            }
          >
            {stories.map((post) => {
              const href = getBlogPostPath(post.slug);
              return (
                <article
                  key={post.id}
                  className={
                    isExpanded
                      ? 'group flex flex-col rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]'
                      : 'group snap-start shrink-0 w-[72vw] max-w-[270px] md:w-auto md:max-w-none flex flex-col rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]'
                  }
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
                    <div className="relative aspect-[16/9] w-full bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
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
                          <span className="font-display text-xs font-bold tracking-tight text-white/90">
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
                          {post.sourceName ? ` · ${post.sourceName}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                          <Clock className="w-2.5 h-2.5" aria-hidden="true" />
                          {post.publishedAt && post.sourceName
                            ? formatBlogDate(post.publishedAt)
                            : `${post.readingTimeMinutes} min`}
                        </span>
                      </div>
                      <h3 className="font-display text-[13.5px] sm:text-[14px] font-bold tracking-[-0.015em] leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors line-clamp-2">
                        {post.title}
                      </h3>
                      {isExpanded && post.excerpt && (
                        <p className="text-[12px] leading-snug text-[#475569] dark:text-[#94A3B8] line-clamp-2">
                          {post.excerpt}
                        </p>
                      )}
                    </div>
                  </a>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
