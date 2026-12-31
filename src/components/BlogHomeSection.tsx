import { useEffect, useState } from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import {
  fetchPublishedBlogPosts,
  toBlogSummary,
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

export function BlogHomeSection({
  onOpenBlog,
  onOpenPost,
  containerStyle,
  limit = 3,
  heading = 'Latest Stories',
  showEmpty = false,
}: BlogHomeSectionProps) {
  const [stories, setStories] = useState<BlogPostSummary[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void fetchPublishedBlogPosts(limit).then((posts) => {
      if (!active) return;
      setStories(posts.map(toBlogSummary));
      setLoaded(true);
    });
    return () => {
      active = false;
    };
  }, [limit]);

  // Stay hidden on homepage until genuine articles are published
  if (!loaded || (!showEmpty && stories.length === 0)) {
    return null;
  }

  const isExpanded = limit > 3;

  return (
    <section
      id={isExpanded ? 'showcase-blog' : 'latest-stories'}
      aria-labelledby={isExpanded ? 'showcase-blog-heading' : 'latest-stories-heading'}
      className="py-10 sm:py-12 border-t border-[#E2E8F0]/80 dark:border-white/[0.08]"
    >
      <div style={containerStyle} className={SECTION_CONTAINER_CLASS}>
        <div className="flex items-center justify-between gap-4 mb-5">
          <h2 id={isExpanded ? 'showcase-blog-heading' : 'latest-stories-heading'} className={SECTION_HEADING_CLASS}>
            {heading}
          </h2>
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

        {stories.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221] px-6 py-10 text-center">
            <p className="text-[13.5px] text-[#64748B] dark:text-[#94A3B8]">
              No published blog articles yet. Publish articles from the Admin Blog tab to show them here.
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
                    ? 'group flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]'
                    : 'group snap-start shrink-0 w-[82vw] max-w-[330px] md:w-auto md:max-w-none flex flex-col rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#CBD5E1] dark:hover:border-white/[0.2]'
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
                  <div className="relative aspect-[16/10] w-full bg-[#F1F5F9] dark:bg-[#0F172A] overflow-hidden">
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
                        <span className="font-display text-sm font-bold tracking-tight text-white/70">
                          {post.category}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 flex flex-col gap-2 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                      <span className="font-semibold text-[#1D4ED8] dark:text-[#7DD3FC]">
                        {post.category}
                      </span>
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {post.readingTimeMinutes} min read
                      </span>
                    </div>
                    <h3 className="font-display text-[15.5px] font-bold tracking-[-0.02em] leading-snug text-[#0A0F1D] dark:text-white group-hover:text-[#1D4ED8] dark:group-hover:text-[#FBBF24] transition-colors line-clamp-2">
                      {post.title}
                    </h3>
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
