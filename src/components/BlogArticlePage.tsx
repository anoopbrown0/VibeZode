import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, Clock, ExternalLink, Link2, Play, Share2 } from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import {
  fetchBlogFeedSummaries,
  fetchFullBlogArticle,
  fetchPublishedBlogPostBySlug,
  formatBlogDate,
  pickFallbackBlogCoverImage,
  resolvePostCoverImage,
  type BlogPost,
  type BlogPostSummary,
} from '../lib/blog';
import { applyPageMeta } from '../lib/seo';
import {
  getBlogPostPath,
  getProjectPath,
  isSafeHref,
  SITE_NAME,
  SITE_ORIGIN,
  slugify,
  toAbsoluteUrl,
} from '../lib/slug';
import { SECTION_CONTAINER_CLASS } from './SectionLayout';

interface BlogArticlePageProps {
  slug: string;
  projects: ShowcaseProject[];
  onGoHome: () => void;
  onOpenBlog: () => void;
  onOpenPost: (slug: string) => void;
  onOpenProject: (project: ShowcaseProject) => void;
  containerStyle?: React.CSSProperties;
}

interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

/** Safe inline markdown parser returning React nodes — never injects raw HTML. */
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*([^*]+)\*\*|`([^`]+)`|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined) {
      nodes.push(<strong key={`b-${key++}`} className="font-semibold text-[#0A0F1D] dark:text-white">{match[2]}</strong>);
    } else if (match[3] !== undefined) {
      nodes.push(
        <code key={`c-${key++}`} className="px-1.5 py-0.5 rounded bg-[#F1F5F9] dark:bg-white/[0.08] font-mono text-[0.9em]">
          {match[3]}
        </code>
      );
    } else if (match[4] !== undefined) {
      nodes.push(<em key={`i-${key++}`}>{match[4]}</em>);
    } else if (match[5] !== undefined && match[6] !== undefined) {
      const href = match[6].trim();
      if (isSafeHref(href)) {
        const external = /^https?:\/\//i.test(href);
        nodes.push(
          <a
            key={`a-${key++}`}
            href={href}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            className="text-[#1D4ED8] dark:text-[#7DD3FC] underline decoration-1 underline-offset-2 hover:opacity-80"
          >
            {match[5]}
          </a>
        );
      } else {
        nodes.push(match[5]);
      }
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

export function extractArticleHeadings(content: string): TocHeading[] {
  const headings: TocHeading[] = [];
  for (const line of content.split(/\r?\n/)) {
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      const text = h2[1].trim();
      headings.push({ id: slugify(text) || `sec-${headings.length}`, text, level: 2 });
      continue;
    }
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      const text = h3[1].trim();
      headings.push({ id: slugify(text) || `sec-${headings.length}`, text, level: 3 });
    }
  }
  return headings;
}

export function SafeMarkdownArticle({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    const h2 = trimmed.match(/^##\s+(.+)$/);
    if (h2) {
      const text = h2[1].trim();
      blocks.push(
        <h2
          key={`h2-${i}`}
          id={slugify(text) || `sec-${i}`}
          className="font-display text-2xl sm:text-[1.65rem] font-extrabold tracking-[-0.025em] text-[#0A0F1D] dark:text-white mt-9 mb-3 scroll-mt-24"
        >
          {renderInline(text)}
        </h2>
      );
      i += 1;
      continue;
    }

    const h3 = trimmed.match(/^###\s+(.+)$/);
    if (h3) {
      const text = h3[1].trim();
      blocks.push(
        <h3
          key={`h3-${i}`}
          id={slugify(text) || `sec-${i}`}
          className="font-display text-xl font-bold tracking-[-0.02em] text-[#0A0F1D] dark:text-white mt-7 mb-2 scroll-mt-24"
        >
          {renderInline(text)}
        </h3>
      );
      i += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={`bq-${i}`}
          className="my-5 pl-4 border-l-2 border-[#38BDF8] italic text-[#334155] dark:text-[#CBD5E1]"
        >
          {quoteLines.map((q, qi) => (
            <p key={qi} className="leading-relaxed">
              {renderInline(q)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ul key={`ul-${i}`} className="my-4 list-disc pl-6 space-y-1.5 text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i += 1;
      }
      blocks.push(
        <ol key={`ol-${i}`} className="my-4 list-decimal pl-6 space-y-1.5 text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          {items.map((item, idx) => (
            <li key={idx}>{renderInline(item)}</li>
          ))}
        </ol>
      );
      continue;
    }

    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() !== '' &&
      !/^(##|###|>|[-*]\s|\d+\.\s)/.test(lines[i].trim())
    ) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push(
      <p key={`p-${i}`} className="my-4 text-[16px] leading-[1.75] text-[#334155] dark:text-[#CBD5E1]">
        {paraLines.map((pl, idx) => (
          <Fragment key={idx}>
            {idx > 0 && ' '}
            {renderInline(pl)}
          </Fragment>
        ))}
      </p>
    );
  }

  return <div className="article-body">{blocks}</div>;
}

export function BlogArticlePage({
  slug,
  projects,
  onGoHome,
  onOpenBlog,
  onOpenPost,
  onOpenProject,
  containerStyle,
}: BlogArticlePageProps) {
  const [post, setPost] = useState<BlogPost | null>(null);
  const [relatedPosts, setRelatedPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingFull, setLoadingFull] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadingFull(false);
    void Promise.all([
      fetchPublishedBlogPostBySlug(slug),
      fetchBlogFeedSummaries(20, { includeNews: false }),
    ]).then(([found, feed]) => {
      if (!active) return;
      setPost(found);
      const candidates = feed.items.filter((p) => !p.externalUrl && p.slug !== slug);
      const sameCategory = found
        ? candidates.filter((p) => p.category === found.category)
        : [];
      const fallback = candidates.filter((p) => !sameCategory.some((s) => s.slug === p.slug));
      setRelatedPosts([...sameCategory, ...fallback].slice(0, 3));
      setLoading(false);

      if (found && (found.externalUrl || found.sourceName)) {
        setLoadingFull(true);
        void fetchFullBlogArticle(found.slug)
          .then((full) => {
            if (!active || !full) return;
            setPost((prev) =>
              prev && prev.slug === found.slug
                ? {
                    ...prev,
                    content: full.fullLoaded ? full.content : prev.content,
                    readingTimeMinutes: full.fullLoaded
                      ? full.readingTimeMinutes
                      : prev.readingTimeMinutes,
                    externalUrl: full.externalUrl ?? prev.externalUrl,
                    sourceName: full.sourceName ?? prev.sourceName,
                  }
                : prev
            );
          })
          .finally(() => {
            if (active) setLoadingFull(false);
          });
      }
    });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!post) return;
    const cover = resolvePostCoverImage(post);
    const articlePath = getBlogPostPath(post.slug);
    const articleUrl = toAbsoluteUrl(articlePath);
    const updatedIso = post.updatedAt?.toDate?.()?.toISOString?.() ?? post.publishedAt;

    applyPageMeta({
      title: post.seoTitle?.trim() || `${post.title} | ${SITE_NAME}`,
      description: post.metaDescription?.trim() || post.excerpt,
      path: articlePath,
      image: cover && !cover.startsWith('data:') ? cover : undefined,
      type: 'article',
      jsonLd: [
        {
          '@type': 'Article',
          headline: post.title,
          description: post.metaDescription?.trim() || post.excerpt,
          author: { '@type': 'Person', name: post.authorName },
          publisher: {
            '@type': 'Organization',
            name: SITE_NAME,
            logo: {
              '@type': 'ImageObject',
              url: `${SITE_ORIGIN}/assets/aistudio/vibezode-logo-light.webp`,
            },
          },
          mainEntityOfPage: articleUrl,
          ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
          ...(updatedIso ? { dateModified: updatedIso } : {}),
          ...(cover && !cover.startsWith('data:') ? { image: cover } : {}),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
            { '@type': 'ListItem', position: 2, name: 'Blog', item: `${SITE_ORIGIN}/blog` },
            { '@type': 'ListItem', position: 3, name: post.title, item: articleUrl },
          ],
        },
      ],
    });
  }, [post]);

  const articleDisplay = useMemo(() => {
    if (!post) return { body: '', referenceUrl: undefined as string | undefined, referenceSource: undefined as string | undefined };
    let body = post.content;
    let referenceUrl =
      post.externalUrl && isSafeHref(post.externalUrl) && /^https?:\/\//i.test(post.externalUrl)
        ? post.externalUrl
        : undefined;
    const referenceSource = post.sourceName || undefined;

    // Extract any trailing ## Source link if not already set, then strip duplicate ## Source section
    const sourceMatch = body.match(/\n*##\s+Source\s*\n+([\s\S]*)$/i);
    if (sourceMatch) {
      if (!referenceUrl) {
        const linkMatch = sourceMatch[1].match(/\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/i);
        if (linkMatch && isSafeHref(linkMatch[1])) {
          referenceUrl = linkMatch[1];
        }
      }
      if (referenceUrl) {
        body = body.slice(0, sourceMatch.index).trimEnd();
      }
    }

    return { body, referenceUrl, referenceSource };
  }, [post]);

  const headings = useMemo(() => extractArticleHeadings(articleDisplay.body), [articleDisplay.body]);

  const relatedGames = useMemo(() => {
    if (!post || !post.relatedGameIds.length) return [];
    const byId = new Map(projects.map((p) => [p.id, p]));
    return post.relatedGameIds
      .map((id) => byId.get(id))
      .filter((p): p is ShowcaseProject => Boolean(p));
  }, [post, projects]);

  const handleCopyShareLink = () => {
    const url = typeof window !== 'undefined' ? window.location.href : toAbsoluteUrl(getBlogPostPath(slug));
    void navigator.clipboard?.writeText(url).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    });
  };

  if (loading) {
    return (
      <div style={containerStyle} className={`${SECTION_CONTAINER_CLASS} py-12 max-w-3xl mx-auto space-y-5`}>
        <div className="h-4 w-40 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
        <div className="h-10 w-4/5 rounded bg-[#E2E8F0] dark:bg-white/[0.08] animate-pulse" />
        <div className="aspect-[16/9] rounded-2xl bg-[#E2E8F0] dark:bg-white/[0.06] animate-pulse" />
      </div>
    );
  }

  if (!post) {
    return (
      <div style={containerStyle} className={`${SECTION_CONTAINER_CLASS} py-20 text-center space-y-4 min-h-[60vh]`}>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0A0F1D] dark:text-white">
          Article not found
        </h1>
        <p className="text-[14.5px] text-[#64748B] dark:text-[#94A3B8]">
          This article may have been unpublished or moved.
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <a
            href="/blog"
            onClick={(e) => {
              e.preventDefault();
              onOpenBlog();
            }}
            className="px-5 py-2.5 rounded-full bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[13px] font-bold"
          >
            Back to Blog
          </a>
        </div>
      </div>
    );
  }

  const cover = resolvePostCoverImage(post);
  const updatedIso = post.updatedAt?.toDate?.()?.toISOString?.();
  const shareUrl = toAbsoluteUrl(getBlogPostPath(post.slug));

  return (
    <article style={containerStyle} className={`${SECTION_CONTAINER_CLASS} py-8 sm:py-12`}>
      <div className="max-w-3xl mx-auto">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
          <a
            href="/"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onGoHome();
            }}
            className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href="/blog"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenBlog();
            }}
            className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
          >
            Blog
          </a>
          <span aria-hidden="true">/</span>
          <span className="truncate font-medium text-[#0A0F1D] dark:text-white max-w-[240px]">
            {post.title}
          </span>
        </nav>

        <header className="mb-7 space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-bold text-[#1D4ED8] dark:text-[#7DD3FC]">
              {post.category}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              {post.readingTimeMinutes} min read
            </span>
          </div>

          <h1 className="font-display text-3xl sm:text-[2.45rem] font-extrabold tracking-[-0.03em] leading-[1.12] text-[#0A0F1D] dark:text-white">
            {post.title}
          </h1>

          <p className="text-[16.5px] leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            {post.excerpt}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#E2E8F0] dark:border-white/[0.1] text-[13px] text-[#64748B] dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-[#0A0F1D] dark:text-white">{post.authorName}</span>
              {post.publishedAt && (
                <time dateTime={post.publishedAt}>
                  Published {formatBlogDate(post.publishedAt)}
                </time>
              )}
              {updatedIso && post.publishedAt && updatedIso.slice(0, 10) !== post.publishedAt.slice(0, 10) && (
                <time dateTime={updatedIso}>
                  Updated {formatBlogDate(updatedIso)}
                </time>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 text-[12px] font-semibold hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy link'}</span>
              </button>
              <a
                href={`https://x.com/intent/tweet?text=${encodeURIComponent(post.title)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E8F0] dark:border-white/15 text-[12px] font-semibold hover:bg-[#F1F5F9] dark:hover:bg-white/10 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </a>
            </div>
          </div>
        </header>

        {cover && (
          <figure className="mb-8 rounded-2xl overflow-hidden border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F1F5F9] dark:bg-[#0F172A]">
            <img
              src={cover}
              alt={post.coverImageAlt || post.title}
              width={1200}
              height={675}
              fetchPriority="high"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const fallback = pickFallbackBlogCoverImage(post);
                if (!e.currentTarget.src.endsWith(fallback)) {
                  e.currentTarget.src = fallback;
                }
              }}
              className="w-full h-auto object-cover"
            />
          </figure>
        )}

        {headings.length >= 2 && (
          <nav
            aria-label="Table of contents"
            className="mb-8 p-5 rounded-2xl border border-[#E2E8F0] dark:border-white/[0.1] bg-[#F8FAFC] dark:bg-[#0B1221]"
          >
            <p className="font-display text-[13px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] mb-2.5">
              On this page
            </p>
            <ul className="space-y-1.5 text-[13.5px]">
              {headings.map((h) => (
                <li key={h.id} className={h.level === 3 ? 'pl-4' : ''}>
                  <a
                    href={`#${h.id}`}
                    className="text-[#334155] dark:text-[#CBD5E1] hover:text-[#1D4ED8] dark:hover:text-[#7DD3FC] transition-colors"
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}

        {loadingFull && (
          <p className="mb-4 text-[12.5px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            Loading full article...
          </p>
        )}

        <SafeMarkdownArticle content={articleDisplay.body} />

        {post.tags.length > 0 && (
          <div className="mt-8 pt-6 border-t border-[#E2E8F0] dark:border-white/[0.08] flex flex-wrap items-center gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-full bg-[#F1F5F9] dark:bg-white/[0.06] text-[12px] font-medium text-[#475569] dark:text-[#CBD5E1]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {articleDisplay.referenceUrl && (
          <aside
            aria-label="Original reference"
            className="mt-8 rounded-2xl border border-[#E2E8F0] dark:border-white/[0.12] bg-[#F8FAFC] dark:bg-[#0B1221] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.09em] text-[#64748B] dark:text-[#94A3B8]">
                Original Reference
              </p>
              <p className="font-display text-[15px] font-bold text-[#0A0F1D] dark:text-white truncate">
                {articleDisplay.referenceSource || post.authorName}
              </p>
              <a
                href={articleDisplay.referenceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[12px] text-[#1D4ED8] dark:text-[#7DD3FC] hover:underline truncate"
              >
                {articleDisplay.referenceUrl}
              </a>
            </div>
            <a
              href={articleDisplay.referenceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] text-[13px] font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity"
            >
              <span>Read original source</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </aside>
        )}

        {relatedGames.length > 0 && (
          <section className="mt-10 pt-8 border-t border-[#E2E8F0] dark:border-white/[0.1]">
            <h2 className="font-display text-xl font-extrabold text-[#0A0F1D] dark:text-white mb-4">
              Play mentioned games
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {relatedGames.map((game) => (
                <a
                  key={game.id}
                  href={getProjectPath(game)}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpenProject(game);
                  }}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] hover:border-[#38BDF8]/50 transition-colors"
                >
                  {game.imageUrl ? (
                    <img
                      src={game.imageUrl}
                      alt={game.title}
                      width={80}
                      height={50}
                      loading="lazy"
                      decoding="async"
                      className="w-20 h-[50px] rounded-lg object-cover shrink-0 bg-[#0F172A]"
                    />
                  ) : (
                    <span className="w-20 h-[50px] rounded-lg bg-[#0F172A] flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 text-[#FBBF24]" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="font-display text-[14px] font-bold text-[#0A0F1D] dark:text-white truncate">
                      {game.title}
                    </p>
                    <p className="text-[12px] text-[#64748B] dark:text-[#94A3B8] truncate">
                      {game.genre || game.category} · Free to play
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}

        {relatedPosts.length > 0 && (
          <section className="mt-10 pt-8 border-t border-[#E2E8F0] dark:border-white/[0.1]">
            <h2 className="font-display text-xl font-extrabold text-[#0A0F1D] dark:text-white mb-4">
              More stories
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {relatedPosts.map((rp) => (
                <a
                  key={rp.id}
                  href={getBlogPostPath(rp.slug)}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    onOpenPost(rp.slug);
                  }}
                  className="p-4 rounded-xl border border-[#E2E8F0] dark:border-white/[0.1] bg-white dark:bg-[#0B1221] hover:border-[#38BDF8]/50 transition-colors space-y-1.5"
                >
                  <p className="text-[11px] font-bold text-[#1D4ED8] dark:text-[#7DD3FC]">
                    {rp.category}
                  </p>
                  <p className="font-display text-[14.5px] font-bold leading-snug text-[#0A0F1D] dark:text-white line-clamp-2">
                    {rp.title}
                  </p>
                  <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {rp.readingTimeMinutes} min read
                  </p>
                </a>
              ))}
            </div>
          </section>
        )}

        <div className="mt-10">
          <a
            href="/blog"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onOpenBlog();
            }}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#1D4ED8] dark:text-[#7DD3FC] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to all articles</span>
          </a>
        </div>
      </div>
    </article>
  );
}
