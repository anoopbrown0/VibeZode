import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Eye,
  FileText,
  ImagePlus,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import type { ShowcaseProject } from '../data/projects';
import {
  BLOG_CATEGORIES,
  deleteBlogPost,
  estimateReadingTime,
  fetchAllBlogPostsForAdmin,
  saveBlogPost,
  type BlogCategory,
  type BlogPost,
  type BlogStatus,
} from '../lib/blog';
import { processCoverImageFile } from '../lib/imageUpload';
import { slugify } from '../lib/slug';
import { SafeMarkdownArticle } from './BlogArticlePage';

interface BlogAdminTabProps {
  user: User | null;
  projects: ShowcaseProject[];
  onFlashSuccess: (msg: string) => void;
  onError: (msg: string) => void;
}

export function BlogAdminTab({
  user,
  projects,
  onFlashSuccess,
  onError,
}: BlogAdminTabProps) {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<BlogPost | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<BlogCategory>('Gaming');
  const [tagsText, setTagsText] = useState('');
  const [authorName, setAuthorName] = useState('VibeZode Team');
  const [status, setStatus] = useState<BlogStatus>('draft');
  const [scheduledFor, setScheduledFor] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverImageData, setCoverImageData] = useState('');
  const [coverImageAlt, setCoverImageAlt] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [relatedGameIds, setRelatedGameIds] = useState<string[]>([]);
  const [gameSearch, setGameSearch] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadPosts = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const items = await fetchAllBlogPostsForAdmin(user);
      setPosts(items);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not load blog articles.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid]);

  const resetForm = () => {
    setEditing(null);
    setTitle('');
    setSlug('');
    setExcerpt('');
    setContent('');
    setCategory('Gaming');
    setTagsText('');
    setAuthorName('VibeZode Team');
    setStatus('draft');
    setScheduledFor('');
    setCoverImageUrl('');
    setCoverImageData('');
    setCoverImageAlt('');
    setSeoTitle('');
    setMetaDescription('');
    setRelatedGameIds([]);
    setPreviewMode(false);
  };

  const selectPostForEdit = (post: BlogPost) => {
    setEditing(post);
    setTitle(post.title);
    setSlug(post.slug);
    setExcerpt(post.excerpt);
    setContent(post.content);
    setCategory(post.category);
    setTagsText(post.tags.join(', '));
    setAuthorName(post.authorName);
    setStatus(post.status);
    setScheduledFor(post.scheduledFor ?? '');
    setCoverImageUrl(post.coverImageUrl ?? '');
    setCoverImageData(post.coverImageData ?? '');
    setCoverImageAlt(post.coverImageAlt ?? '');
    setSeoTitle(post.seoTitle ?? '');
    setMetaDescription(post.metaDescription ?? '');
    setRelatedGameIds(post.relatedGameIds);
    setPreviewMode(false);
  };

  const gameCandidates = useMemo(() => {
    const q = gameSearch.trim().toLowerCase();
    const games = projects.filter((p) => p.category === 'Game');
    if (!q) return games.slice(0, 8);
    return games
      .filter((p) => p.title.toLowerCase().includes(q) || (p.genre?.toLowerCase().includes(q) ?? false))
      .slice(0, 10);
  }, [projects, gameSearch]);

  const handleUploadCover = async (file: File | undefined) => {
    if (!file) return;
    setUploadingCover(true);
    try {
      const compressed = await processCoverImageFile(file);
      setCoverImageData(compressed);
      setCoverImageUrl('');
      onFlashSuccess('Cover image compressed and attached.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not process cover image.');
    } finally {
      setUploadingCover(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = async (nextStatus?: BlogStatus) => {
    if (!user) return;
    setBusy(true);
    try {
      const resolvedStatus = nextStatus ?? status;
      const saved = await saveBlogPost(
        user,
        {
          slug: slug.trim() || slugify(title),
          title,
          excerpt,
          content,
          category,
          tags: tagsText.split(',').map((t) => t.trim()).filter(Boolean),
          authorName,
          status: resolvedStatus,
          scheduledFor: resolvedStatus === 'scheduled' ? scheduledFor : undefined,
          coverImageUrl: coverImageUrl.trim() || undefined,
          coverImageData: coverImageData || undefined,
          coverImageAlt: coverImageAlt.trim() || undefined,
          seoTitle: seoTitle.trim() || undefined,
          metaDescription: metaDescription.trim() || undefined,
          relatedGameIds,
        },
        editing
      );
      setStatus(resolvedStatus);
      setEditing(saved);
      await loadPosts();
      onFlashSuccess(
        resolvedStatus === 'published'
          ? `Published "${saved.title}" — sitemap updates automatically.`
          : `Saved "${saved.title}" as ${resolvedStatus}.`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not save article.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (post: BlogPost) => {
    if (!user) return;
    setBusy(true);
    try {
      await deleteBlogPost(user, post.id);
      if (editing?.id === post.id) resetForm();
      await loadPosts();
      onFlashSuccess(`Deleted "${post.title}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not delete article.');
    } finally {
      setBusy(false);
    }
  };

  const effectiveSlug = slugify(slug || title || 'article-slug');
  const effectiveSeoTitle = (seoTitle || title || 'Article Title').trim();
  const effectiveMetaDesc = (metaDescription || excerpt || 'Article description preview...').trim();
  const readingMins = estimateReadingTime(content);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[260px_minmax(0,1fr)] gap-5">
      {/* Article list */}
      <aside className="space-y-3">
        <button
          type="button"
          onClick={resetForm}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#060E1D] text-[13px] font-bold hover:bg-[#E0F2FE] transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>New article</span>
        </button>

        <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
          {loading ? (
            <p className="text-[12.5px] text-[#94A3B8] px-2">Loading articles...</p>
          ) : posts.length === 0 ? (
            <div className="rounded-xl border border-white/10 bg-[#040914] p-4 text-[12.5px] text-[#94A3B8]">
              No articles yet. Create a genuine draft or publish your first story.
            </div>
          ) : (
            posts.map((post) => {
              const active = editing?.id === post.id;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => selectPostForEdit(post)}
                  className={`w-full text-left p-3 rounded-xl border transition-colors ${
                    active
                      ? 'bg-[#1D6BFF]/20 border-[#38BDF8]/50 text-white'
                      : 'bg-[#040914] border-white/10 text-[#CBD5E1] hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10.5px] uppercase tracking-wider mb-1">
                    <span className="font-bold text-[#7DD3FC]">{post.category}</span>
                    <span
                      className={
                        post.status === 'published'
                          ? 'text-emerald-300'
                          : post.status === 'scheduled'
                            ? 'text-amber-300'
                            : 'text-[#94A3B8]'
                      }
                    >
                      {post.status}
                    </span>
                  </div>
                  <p className="text-[13px] font-semibold line-clamp-2">{post.title}</p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Editor */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] text-[#94A3B8]">
            <FileText className="w-4 h-4 text-[#7DD3FC]" />
            <span className="font-semibold text-white">
              {editing ? `Editing: ${editing.title}` : 'Create new article'}
            </span>
            <span>· {readingMins} min read</span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewMode((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-[12px] font-semibold"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewMode ? 'Back to editor' : 'Preview'}</span>
          </button>
        </div>

        {previewMode ? (
          <div className="rounded-2xl border border-white/10 bg-white dark:bg-[#0B1221] p-6 text-[#0A0F1D] dark:text-white space-y-4">
            <p className="text-[12px] font-bold text-[#1D4ED8] dark:text-[#7DD3FC]">{category}</p>
            <h1 className="font-display text-2xl font-extrabold">{title || 'Untitled article'}</h1>
            <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8]">{excerpt}</p>
            {(coverImageData || coverImageUrl) && (
              <img
                src={coverImageData || coverImageUrl}
                alt={coverImageAlt || title}
                className="w-full max-h-72 object-cover rounded-xl"
              />
            )}
            <SafeMarkdownArticle content={content || '_Start writing your article content..._'} />
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Article Title (H1)</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (!editing && !slug) setSlug(slugify(e.target.value));
                  }}
                  placeholder="How to build a 3D racing game with one prompt"
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13.5px] text-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">URL Slug (/blog/...)</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(slugify(e.target.value))}
                  placeholder="how-to-build-3d-racing-game"
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] font-mono text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as BlogCategory)}
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                >
                  {BLOG_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Author</label>
                <input
                  type="text"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as BlogStatus)}
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="scheduled">Scheduled</option>
                </select>
              </div>
            </div>

            {status === 'scheduled' && (
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Schedule Date (ISO / Local)</label>
                <input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                  className="h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                />
              </div>
            )}

            <div>
              <label className="block text-[11.5px] text-[#94A3B8] mb-1">Excerpt (shown on homepage & cards)</label>
              <textarea
                rows={2}
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="A concise 1–2 sentence summary (10–300 chars)"
                className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
              />
            </div>

            <div>
              <label className="block text-[11.5px] text-[#94A3B8] mb-1">
                Content (supports ## Headings, ### Subheadings, **bold**, *italic*, `code`, lists, &gt; quotes, [links](https://...))
              </label>
              <textarea
                rows={10}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="## Introduction&#10;Write your authentic guide or creator story here..."
                className="w-full p-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] font-mono text-white leading-relaxed"
              />
            </div>

            {/* Cover image upload + URL */}
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Cover Image URL or Upload</label>
                <input
                  type="url"
                  value={coverImageUrl}
                  onChange={(e) => {
                    setCoverImageUrl(e.target.value);
                    if (e.target.value.trim()) setCoverImageData('');
                  }}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                />
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUploadCover(e.target.files?.[0])}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/15 inline-flex items-center gap-2 text-[12.5px] font-semibold"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span>{uploadingCover ? 'Compressing...' : 'Upload cover'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Cover Image Alt Text</label>
                <input
                  type="text"
                  value={coverImageAlt}
                  onChange={(e) => setCoverImageAlt(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                />
              </div>
              <div>
                <label className="block text-[11.5px] text-[#94A3B8] mb-1">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={tagsText}
                  onChange={(e) => setTagsText(e.target.value)}
                  placeholder="threejs, racing, prompts"
                  className="w-full h-10 px-3 rounded-xl bg-[#040914] border border-white/15 text-[13px] text-white"
                />
              </div>
            </div>

            {/* Related games internal links */}
            <div className="rounded-xl border border-white/10 bg-[#040914] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-white">
                  Internal Game Links ({relatedGameIds.length}/6)
                </span>
                <div className="relative w-52">
                  <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={gameSearch}
                    onChange={(e) => setGameSearch(e.target.value)}
                    placeholder="Find game..."
                    className="w-full h-8 pl-8 pr-2 rounded-lg bg-[#081020] border border-white/15 text-[12px] text-white"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {gameCandidates.map((g) => {
                  const selected = relatedGameIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        setRelatedGameIds((prev) =>
                          selected
                            ? prev.filter((id) => id !== g.id)
                            : prev.length < 6
                              ? [...prev, g.id]
                              : prev
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg text-[11.5px] font-medium border transition-colors ${
                        selected
                          ? 'bg-[#38BDF8]/20 border-[#38BDF8]/60 text-[#BAE6FD]'
                          : 'bg-white/[0.04] border-white/10 text-[#CBD5E1] hover:border-white/25'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {g.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SEO metadata & live SERP preview */}
            <div className="rounded-xl border border-white/10 bg-[#040914] p-4 space-y-3">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                SEO &amp; Search Preview
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11.5px] text-[#94A3B8] mb-1">Custom SEO Title</label>
                  <input
                    type="text"
                    value={seoTitle}
                    onChange={(e) => setSeoTitle(e.target.value)}
                    placeholder={title || 'Defaults to article title'}
                    className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[12.5px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] text-[#94A3B8] mb-1">Custom Meta Description</label>
                  <input
                    type="text"
                    value={metaDescription}
                    onChange={(e) => setMetaDescription(e.target.value)}
                    placeholder={excerpt || 'Defaults to excerpt'}
                    className="w-full h-9 px-3 rounded-lg bg-[#081020] border border-white/15 text-[12.5px] text-white"
                  />
                </div>
              </div>
              <div className="rounded-lg bg-white p-3.5 text-left space-y-0.5">
                <p className="text-[11px] text-[#4D5156] truncate">
                  https://vibezode.com/blog/{effectiveSlug}
                </p>
                <p className="text-[15.5px] font-medium text-[#1A0DAB] truncate">
                  {effectiveSeoTitle}
                </p>
                <p className="text-[12.5px] text-[#4D5156] line-clamp-2">
                  {effectiveMetaDesc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave('draft')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-[13px] font-semibold disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>Save Draft</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSave('published')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#F5C542] hover:bg-[#FDE047] text-[#110C02] text-[13px] font-bold disabled:opacity-50"
              >
                <span>{editing?.status === 'published' ? 'Update Published' : 'Publish Article'}</span>
              </button>
              {editing?.status === 'published' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSave('draft')}
                  className="px-4 py-2.5 rounded-xl bg-white/5 border border-white/15 text-[12.5px] font-semibold hover:bg-white/10 disabled:opacity-50"
                >
                  Unpublish
                </button>
              )}
              {editing && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDelete(editing)}
                  className="ml-auto inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-200 text-[12.5px] font-semibold disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
