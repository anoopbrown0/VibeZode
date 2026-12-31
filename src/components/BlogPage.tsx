import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Clock, Search, X } from 'lucide-react';
import {
  BLOG_CATEGORIES,
  fetchPublishedBlogPosts,
  formatBlogDate,
  toBlogSummary,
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

const POSTS_PER_PAGE = 9;

export function BlogPage({ onGoHome, onOpenPost, containerStyle }: BlogPageProps) {
  const [posts, setPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<'All' | BlogCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const p = Number(new URLSearchParams(window.location.search).get('page') || '1');
    return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
  });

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
    setLoading(true);
    void fetchPublishedBlogPosts(100).then((items) => {
      if (!active) return;
      setPosts(items.map(toBlogSummary));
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

  const totalPages = Math.max(1, Math.ceil(filtered.length / POSTS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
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

      <header className="mb-8 sm:mb-10 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0A0F1D] dark:text-white">
          VibeZode Blog
        </h1>
        <p className="mt-2.5 text-[15px] sm:text-[16px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
          Stories, tutorials, and practical notes on browser games, AI prompts, Indian games, and building faster with vibe coding.
        </p>
      </header>

      {/* Search + Category filters */}
      <div className="mb-8 space-y-4">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search articles, topics, or authors..."
            aria-label="Search blog articles"
            className="w-full h-11 pl-10 pr-9 rounded-xl border border-[#E2E8F0] dark:border-white/[0.12] bg-white dark:bg-[#0B1221] text-[14px] text-[#0A0F1D] dark:text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#38BDF8]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPage(1);
              }}
              aria-label="Clear blog search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0A0F1D] dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['All', ...BLOG_CATEGORIES] as const).map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setActiveCategory(cat);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold transition-colors whitespace-nowrap ${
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.08] overflow-hidden bg-white dark:bg-[#0B1221]"
            >
              <div className="aspect-[16/10] bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-24 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
                <div className="h-5 w-4/5 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
                <div className="h-3.5 w-full rounded bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ) : pageItems.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] px-6 py-16 text-center space-y-3">
          <h2 className="font-display text-xl font-bold text-[#0A0F1D] dark:text-white">
            {posts.length === 0 ? 'No articles published yet' : 'No matching articles'}
          </h2>
          <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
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
              className="mt-2 px-5 py-2.5 rounded-full bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[13px] font-bold"
            >
              Show all articles
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {pageItems.map((post) => {
              const href = getBlogPostPath(post.slug);
              return (
                <article
                  key={post.id}
                  className="group flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]"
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
                    <div className="aspect-[16/10] w-full bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
                      {post.coverImage ? (
                        <img
                          src={post.coverImage}
                          alt={post.coverImageAlt || post.title}
                          width={640}
                          height={400}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.05]"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#020B24] flex items-center justify-center">
                          <span className="font-display text-sm font-bold text-white/70">
                            {post.category}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="p-5 flex flex-col gap-2.5 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                        <span className="font-semibold text-[#1D4ED8] dark:text-[#7DD3FC]">
                          {post.category}
                        </span>
                        <span className="inline-flex items-center gap-1 whitespace-nowrap">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {post.readingTimeMinutes} min read
                        </span>
                      </div>
                      <h2 className="font-display text-[17px] font-bold tracking-[-0.02em] leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors">
                        {post.title}
                      </h2>
                      <p className="text-[13.5px] leading-relaxed text-[#475569] dark:text-[#94A3B8] line-clamp-2 flex-1">
                        {post.excerpt}
                      </p>
                      <div className="pt-2 flex items-center justify-between text-[12px] text-[#64748B] dark:text-[#94A3B8] border-t border-[#E2E8F0]/70 dark:border-white/[0.06]">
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
            <nav aria-label="Blog pagination" className="mt-10 flex items-center justify-center gap-2">
              <a
                href={safePage > 2 ? `/blog?page=${safePage - 1}` : '/blog'}
                aria-disabled={safePage === 1}
                onClick={(e) => {
                  e.preventDefault();
                  if (safePage > 1) changePage(safePage - 1);
                }}
                className={`inline-flex items-center gap-1 px-4 py-2 rounded-full text-[13px] font-semibold border transition-colors ${
                  safePage === 1
                    ? 'opacity-40 pointer-events-none border-[#E2E8F0] dark:border-white/10'
                    : 'border-[#E2E8F0] dark:border-white/15 hover:bg-[#F1F5F9] dark:hover:bg-white/10'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous</span>
              </a>
              <span className="px-3 text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                Page {safePage} of {totalPages}
              </span>
              <a
                href={`/blog?page=${Math.min(totalPages, safePage + 1)}`}
                aria-disabled={safePage === totalPages}
                onClick={(e) => {
                  e.preventDefault();
                  if (safePage < totalPages) changePage(safePage + 1);
                }}
                className={`inline-flex items-center gap-1 px-4 py-2 rounded-full text-[13px] font-semibold border transition-colors ${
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
  );
}
