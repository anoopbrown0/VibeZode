import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy,
  Gamepad2,
  LayoutDashboard,
  LayoutGrid,
  Layers,
  Link2,
  LogIn,
  Mail,
  Moon,
  Paintbrush,
  Play,
  Plus,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  INITIAL_PROJECTS,
  type ProjectCategory,
  type ShowcaseProject,
} from './data/projects';
import {
  createSubmission,
  deleteUserBookmark,
  fetchPublicSubmissions,
  fetchUserBookmarks,
  mapSubmissionToProject,
  removeSubmission,
  saveUserBookmark,
  updateSubmissionCoverImage,
} from './lib/submissions';
import {
  applyCatalogOverride,
  applyFeaturedPlacements,
  deleteCatalogOverride,
  EMPTY_FEATURED_PLACEMENTS,
  fetchCatalogOverrides,
  fetchFeaturedPlacements,
  getAdminRankForProject,
  getFeaturedSlotIds,
  isOwnerUser,
  OWNER_EMAIL,
  permanentlyDeleteCatalogEntry,
  saveCatalogOverride,
  saveFeaturedPlacements,
  type CatalogOverrideDoc,
  type CatalogOverridePatch,
  type FeaturedPlacements,
  type FeaturedSlotValues,
  type RankingSlot,
} from './lib/admin';
import {
  cloneConfig,
  DEFAULT_DESIGN_CONFIG,
  fetchDraftDesign,
  fetchPublishedDesign,
  publishDesign,
  readCachedPublishedDesign,
  saveDraftDesign,
  type BannerElementKey,
  type DeviceBreakpoint,
  type SiteDesignConfig,
} from './lib/designConfig';
import {
  applyPageMeta,
  buildCategoryJsonLd,
  buildHomeJsonLd,
  buildProjectJsonLd,
} from './lib/seo';
import {
  DEFAULT_HOME_DESCRIPTION,
  DEFAULT_HOME_TITLE,
  getBlogPostPath,
  getCategoryPath,
  getProjectPath,
  getProjectSlug,
  parseAppRoute,
  SITE_NAME,
  slugify,
} from './lib/slug';
import { useAuth } from './context/AuthContext';
import { BrandLogo } from './components/BrandLogo';
import { BottomDock } from './components/BottomDock';
import { MarvelIcon } from './components/MarvelIcon';
import {
  ProjectCardGrid,
  SECTION_CONTAINER_CLASS,
  SECTION_HEADING_CLASS,
  SECTION_PADDING_Y_CLASS,
} from './components/SectionLayout';
import { AiToolsHeader, FEATURED_AI_TOOLS, ToolEmblem } from './components/AiToolsHeader';
import { ProductOfTheMonth } from './components/ProductOfTheMonth';
import { FeaturedRankedSection } from './components/FeaturedRankedSection';
import { TiltShowcaseCard } from './components/TiltShowcaseCard';
import type { SubmitProjectPayload } from './components/SubmitPromptModal';

const Leaderboard = lazy(() =>
  import('./components/Leaderboard').then((m) => ({ default: m.Leaderboard }))
);
const ShowcaseSection = lazy(() =>
  import('./components/ShowcaseSection').then((m) => ({ default: m.ShowcaseSection }))
);
const ProjectModal = lazy(() =>
  import('./components/ProjectModal').then((m) => ({ default: m.ProjectModal }))
);
const AdminPanelModal = lazy(() =>
  import('./components/AdminPanelModal').then((m) => ({ default: m.AdminPanelModal }))
);
const CustomizeEditorPanel = lazy(() =>
  import('./components/CustomizeEditorPanel').then((m) => ({ default: m.CustomizeEditorPanel }))
);
const SubmitPromptModal = lazy(() =>
  import('./components/SubmitPromptModal').then((m) => ({ default: m.SubmitPromptModal }))
);
const BlogHomeSection = lazy(() =>
  import('./components/BlogHomeSection').then((m) => ({ default: m.BlogHomeSection }))
);
const BlogPage = lazy(() =>
  import('./components/BlogPage').then((m) => ({ default: m.BlogPage }))
);
const BlogArticlePage = lazy(() =>
  import('./components/BlogArticlePage').then((m) => ({ default: m.BlogArticlePage }))
);

type FilterMode =
  | 'All'
  | ProjectCategory
  | 'Interactive'
  | 'Community'
  | 'Saved';
type SortMode = 'curated' | 'popular' | 'shortest' | 'title';
type ThemeMode = 'light' | 'dark';

const STORAGE_SAVED_KEY = 'monoprompt_saved_ids';
const STORAGE_LIKED_KEY = 'wall_of_prompt_liked_ids';
const STORAGE_THEME_KEY = 'wall_of_prompt_theme';

export default function App() {
  const {
    user,
    authReady,
    signingIn,
    authError,
    authErrorCode,
    isTopLevel,
    signInWithGoogle,
    signInWithGoogleRedirect,
    signOutUser,
    clearAuthError,
  } = useAuth();
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_THEME_KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      return 'light';
    }
    return 'light';
  });

  const [communityProjects, setCommunityProjects] = useState<ShowcaseProject[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  });
  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LIKED_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string') : [];
    } catch {
      return [];
    }
  });

  const [activeView, setActiveView] = useState<'discover' | 'showcase' | 'leaderboard' | 'blog' | 'blogPost'>('discover');
  const [activeBlogSlug, setActiveBlogSlug] = useState<string>('');
  const [filter, setFilter] = useState<FilterMode>('Game');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [appSubFilter, setAppSubFilter] = useState<'all' | 'website' | 'dashboard'>('all');
  const [sortMode, setSortMode] = useState<SortMode>('curated');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(25);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminTab, setAdminTab] = useState<'featured' | 'manage' | 'add' | 'import'>('featured');
  const [adminEditId, setAdminEditId] = useState<string | null>(null);
  const [catalogOverrides, setCatalogOverrides] = useState<Record<string, CatalogOverrideDoc>>({});
  const [featuredPlacements, setFeaturedPlacements] = useState<FeaturedPlacements>({
    ...EMPTY_FEATURED_PLACEMENTS,
  });
  const isSiteOwner = isOwnerUser(user);

  // Design customization state (published loaded immediately from cache so padding never jumps)
  const [publishedDesign, setPublishedDesign] = useState<SiteDesignConfig>(
    () => readCachedPublishedDesign() ?? cloneConfig(DEFAULT_DESIGN_CONFIG)
  );
  const [draftDesign, setDraftDesign] = useState<SiteDesignConfig>(
    () => readCachedPublishedDesign() ?? cloneConfig(DEFAULT_DESIGN_CONFIG)
  );
  const [customizeMode, setCustomizeMode] = useState(false);
  const [customizeDevice, setCustomizeDevice] = useState<DeviceBreakpoint>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 768) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  });
  const [viewportBreakpoint, setViewportBreakpoint] = useState<DeviceBreakpoint>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 768) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  });
  const [designPast, setDesignPast] = useState<SiteDesignConfig[]>([]);
  const [designFuture, setDesignFuture] = useState<SiteDesignConfig[]>([]);
  const [designDirty, setDesignDirty] = useState(false);
  const [designSaving, setDesignSaving] = useState(false);
  const [designPublishing, setDesignPublishing] = useState(false);
  const [designStatus, setDesignStatus] = useState('');
  const [designError, setDesignError] = useState('');

  // Inline owner delete confirmation & toast feedback
  const [pendingDelete, setPendingDelete] = useState<ShowcaseProject | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Showcase slot email purchase popup state
  const [showcaseEmailOpen, setShowcaseEmailOpen] = useState(false);
  const [showcaseProductInput, setShowcaseProductInput] = useState('');
  const [showcaseEmailCopied, setShowcaseEmailCopied] = useState(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((cur) => (cur === msg ? '' : cur)), 3200);
  };

  useEffect(() => {
    const onResize = () => {
      const next: DeviceBreakpoint =
        window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop';
      setViewportBreakpoint(next);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setVisibleCount(25);
  }, [filter, selectedGenre, appSubFilter, selectedToolId, sortMode, searchQuery]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedIds));
    } catch {
      // ignore storage errors
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LIKED_KEY, JSON.stringify(likedIds));
    } catch {
      // ignore storage errors
    }
  }, [likedIds]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (activeView !== 'discover') setActiveView('discover');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      }
      if (e.key === 'Escape' && showcaseEmailOpen) {
        setShowcaseEmailOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeView, showcaseEmailOpen]);

  useEffect(() => {
    let active = true;
    const loadSubmissions = async () => {
      try {
        const docs = await fetchPublicSubmissions();
        if (!active) return;
        const mapped = docs.map((entry, idx) =>
          mapSubmissionToProject(entry.id, entry.data, INITIAL_PROJECTS.length + idx + 1)
        );
        setCommunityProjects(mapped);
      } catch (err) {
        console.error('Failed to load community submissions:', err);
      }
    };
    void loadSubmissions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    let active = true;
    const loadBookmarks = async () => {
      try {
        const remoteIds = await fetchUserBookmarks(user.uid);
        if (!active) return;
        setSavedIds(remoteIds);
      } catch (err) {
        console.error('Failed to load user bookmarks:', err);
      }
    };
    void loadBookmarks();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  useEffect(() => {
    let active = true;
    const loadOwnerConfig = async () => {
      const [overridesMap, placements, pubDesign] = await Promise.all([
        fetchCatalogOverrides(),
        fetchFeaturedPlacements(),
        fetchPublishedDesign(),
      ]);
      if (!active) return;
      setCatalogOverrides(overridesMap);
      setFeaturedPlacements(placements);
      setPublishedDesign(pubDesign);
      setDraftDesign(pubDesign);
      if (pubDesign.colors.themeMode === 'light' || pubDesign.colors.themeMode === 'dark') {
        try {
          if (!localStorage.getItem(STORAGE_THEME_KEY)) {
            setTheme(pubDesign.colors.themeMode);
          }
        } catch {
          // ignore storage errors
        }
      }
    };
    void loadOwnerConfig();
    return () => {
      active = false;
    };
  }, []);

  // Load owner-only design draft strictly after verified owner auth
  useEffect(() => {
    if (!authReady || !isSiteOwner || !user) return;
    let active = true;
    const loadDraft = async () => {
      const draft = await fetchDraftDesign(user);
      if (!active) return;
      if (draft) {
        setDraftDesign(draft);
      }
    };
    void loadDraft();
    return () => {
      active = false;
    };
  }, [authReady, isSiteOwner, user]);

  // Ensure Customize mode automatically exits if owner signs out or enters mobile view
  useEffect(() => {
    if ((!isSiteOwner || viewportBreakpoint === 'mobile') && customizeMode) {
      setCustomizeMode(false);
    }
  }, [isSiteOwner, viewportBreakpoint, customizeMode]);

  const activeDesign = isSiteOwner && customizeMode ? draftDesign : publishedDesign;
  const activeBreakpoint: DeviceBreakpoint =
    isSiteOwner && customizeMode ? customizeDevice : viewportBreakpoint;
  const activeLayout = activeDesign.layouts[activeBreakpoint];
  const defaultLayout = DEFAULT_DESIGN_CONFIG.layouts[activeBreakpoint];
  const hasCustomLayout =
    (isSiteOwner && customizeMode) ||
    activeLayout.columns !== defaultLayout.columns ||
    activeLayout.cardGap !== defaultLayout.cardGap ||
    activeLayout.rowGap !== defaultLayout.rowGap ||
    activeLayout.paddingX !== defaultLayout.paddingX ||
    activeLayout.paddingY !== defaultLayout.paddingY ||
    activeLayout.maxWidth !== defaultLayout.maxWidth;
  const hasCustomBgLight =
    activeDesign.colors.bgLight.toLowerCase() !== DEFAULT_DESIGN_CONFIG.colors.bgLight.toLowerCase();
  const hasCustomBgDark =
    activeDesign.colors.bgDark.toLowerCase() !== DEFAULT_DESIGN_CONFIG.colors.bgDark.toLowerCase();
  const customPageBg =
    theme === 'dark'
      ? hasCustomBgDark
        ? activeDesign.colors.bgDark
        : undefined
      : hasCustomBgLight
        ? activeDesign.colors.bgLight
        : undefined;

  const gridStyleOverride = hasCustomLayout
    ? {
        gridTemplateColumns: `repeat(${activeLayout.columns}, minmax(0, 1fr))`,
        columnGap: `${activeLayout.cardGap}px`,
        rowGap: `${activeLayout.rowGap}px`,
      }
    : undefined;

  const containerStyleOverride = hasCustomLayout
    ? {
        maxWidth: `${activeLayout.maxWidth}px`,
        paddingLeft: `${activeLayout.paddingX}px`,
        paddingRight: `${activeLayout.paddingX}px`,
      }
    : undefined;

  const rawProjects = useMemo(
    () =>
      [...communityProjects, ...INITIAL_PROJECTS].map((project, idx) => ({
        ...project,
        index: String(idx + 1).padStart(2, '0'),
      })),
    [communityProjects]
  );

  const adminRawProjects = useMemo(
    () => rawProjects.filter((p) => !catalogOverrides[p.id]?.deleted),
    [rawProjects, catalogOverrides]
  );

  const allProjects = useMemo(() => {
    const merged: ShowcaseProject[] = [];
    for (const p of rawProjects) {
      const next = applyCatalogOverride(p, catalogOverrides[p.id]);
      if (!next) continue;
      const hasRealCover = Boolean(next.imageUrl?.trim()) || Boolean(next.media && next.media.length > 0);
      const hasPlayableTarget = Boolean(next.websiteUrl?.trim()) || Boolean(next.demoKey);
      if (!hasRealCover || !hasPlayableTarget) continue;
      merged.push(next);
    }
    return merged.map((project, idx) => ({
      ...project,
      index: String(idx + 1).padStart(2, '0'),
    }));
  }, [rawProjects, catalogOverrides]);

  const gameFeaturedIds = useMemo(
    () => getFeaturedSlotIds(featuredPlacements, 'Game'),
    [featuredPlacements]
  );

  const appFeaturedIds = useMemo(
    () => getFeaturedSlotIds(featuredPlacements, 'App'),
    [featuredPlacements]
  );

  const featuredIds = useMemo(
    () => [...gameFeaturedIds, ...appFeaturedIds],
    [gameFeaturedIds, appFeaturedIds]
  );

  const getAdminRank = (project: ShowcaseProject): RankingSlot | null =>
    getAdminRankForProject(featuredPlacements, project);

  // Rank games and apps by plays descending, with owner-pinned slots #1–#5 scaled consistently
  const curatedProjects = useMemo(
    () => applyFeaturedPlacements(allProjects, featuredPlacements),
    [allProjects, featuredPlacements]
  );

  const filterCounts = useMemo(
    () => ({
      All: allProjects.length,
      Game: allProjects.filter((p) => p.category === 'Game').length,
      App: allProjects.filter((p) => p.category === 'App' || p.category === 'Dashboard').length,
      Website: allProjects.filter((p) => p.category === 'App').length,
      Dashboard: allProjects.filter((p) => p.category === 'Dashboard').length,
      Interactive: allProjects.filter((p) => Boolean(p.demoKey)).length,
      Community: allProjects.filter((p) => Boolean(p.isUserSubmitted)).length,
      Saved: savedIds.length,
    }),
    [allProjects, savedIds.length]
  );

  const getCanonicalGenre = (p: ShowcaseProject): string | undefined => {
    if (p.category === 'Game') {
      if (p.genre === 'Marvel' || p.tags?.includes('Marvel')) return 'Marvel';
      if (p.genre === 'Indian Games' || p.tags?.includes('Indian Games')) return 'Indian Games';
    }
    return p.genre;
  };

  const isPlayableGame = (p: ShowcaseProject) =>
    Boolean(p.websiteUrl?.trim()) || Boolean(p.demoKey);

  const marvelGames = useMemo(
    () =>
      allProjects.filter(
        (p) => p.category === 'Game' && getCanonicalGenre(p) === 'Marvel' && isPlayableGame(p)
      ),
    [allProjects]
  );

  const marvelGameIds = useMemo(
    () => new Set(marvelGames.map((p) => p.id)),
    [marvelGames]
  );

  const availableGenres = useMemo(() => {
    const counts = new Map<string, number>();
    const isAppsView = filter === 'App' || filter === 'Dashboard';
    for (const p of allProjects) {
      if (isAppsView) {
        if ((p.category === 'App' || p.category === 'Dashboard') && p.genre) {
          counts.set(p.genre, (counts.get(p.genre) ?? 0) + 1);
        }
      } else if (p.category === 'Game') {
        const canonical = getCanonicalGenre(p);
        if (canonical) {
          counts.set(canonical, (counts.get(canonical) ?? 0) + 1);
        }
      }
    }
    if (!isAppsView && counts.has('Marvel')) {
      counts.set('Marvel', marvelGames.length);
    }
    return [...counts.entries()].sort((a, b) => {
      if (!isAppsView) {
        if (a[0] === 'Marvel') return -1;
        if (b[0] === 'Marvel') return 1;
        if (a[0] === 'Indian Games') return -1;
        if (b[0] === 'Indian Games') return 1;
      }
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    });
  }, [allProjects, filter, marvelGames.length]);

  const showMarvelShelf =
    marvelGames.length > 0 &&
    !searchQuery.trim() &&
    !selectedToolId &&
    selectedGenre === 'All' &&
    (filter === 'All' || filter === 'Game');

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = curatedProjects.filter((project) => {
      if (filter === 'Saved' && !savedIds.includes(project.id)) return false;
      if (filter === 'Interactive' && !project.demoKey) return false;
      if (filter === 'Community' && !project.isUserSubmitted) return false;
      if (filter === 'App') {
        if (appSubFilter === 'website') {
          if (project.category !== 'App') return false;
        } else if (appSubFilter === 'dashboard') {
          if (project.category !== 'Dashboard') return false;
        } else if (project.category !== 'App' && project.category !== 'Dashboard') {
          return false;
        }
      } else if (
        filter !== 'All' &&
        filter !== 'Saved' &&
        filter !== 'Interactive' &&
        filter !== 'Community' &&
        project.category !== filter
      ) {
        return false;
      }
      if (
        selectedGenre !== 'All' &&
        (filter === 'Game' || filter === 'All')
      ) {
        if (getCanonicalGenre(project) !== selectedGenre) {
          return false;
        }
      } else if (showMarvelShelf && project.category === 'Game' && marvelGameIds.has(project.id)) {
        // Keep Marvel games exclusively in the Marvel section so they never duplicate in the general Games section
        return false;
      }
      if (selectedToolId) {
        const tool = FEATURED_AI_TOOLS.find((t) => t.id === selectedToolId);
        if (tool) {
          const haystack = `${project.model ?? ''} ${project.description} ${project.prompt}`.toLowerCase();
          if (!tool.keywords.some((kw) => haystack.includes(kw))) return false;
        }
      }
      if (!q) return true;
      return (
        project.title.toLowerCase().includes(q) ||
        project.summary.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        project.prompt.toLowerCase().includes(q) ||
        project.category.toLowerCase().includes(q) ||
        (project.genre?.toLowerCase().includes(q) ?? false) ||
        (project.model?.toLowerCase().includes(q) ?? false) ||
        project.author.toLowerCase().includes(q) ||
        (project.websiteUrl?.toLowerCase().includes(q) ?? false)
      );
    });

    let sorted: ShowcaseProject[];
    if (sortMode === 'shortest') {
      sorted = [...list].sort((a, b) => a.promptWords - b.promptWords);
    } else if (sortMode === 'title') {
      sorted = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === 'popular') {
      sorted = [...list].sort(
        (a, b) => (b.plays ?? 0) - (a.plays ?? 0) || (b.likes ?? 0) - (a.likes ?? 0) || a.title.localeCompare(b.title)
      );
    } else {
      // Preserve curated order so newly added/custom games & pinned slots stay right at the top
      sorted = list;
    }
    return sorted;
  }, [curatedProjects, filter, selectedGenre, appSubFilter, selectedToolId, savedIds, searchQuery, sortMode, showMarvelShelf, marvelGameIds]);

  const activeProject = useMemo(
    () => curatedProjects.find((p) => p.id === activeProjectId) ?? allProjects.find((p) => p.id === activeProjectId) ?? null,
    [curatedProjects, allProjects, activeProjectId]
  );

  // Resolve initial SEO-friendly path (/games/:slug, /apps/:slug, /prompts/:slug, /category/:slug, /blog, /blog/:slug, /showcase, /leaderboard) and legacy query params
  const handledShareLinkRef = useRef(false);
  useEffect(() => {
    if (handledShareLinkRef.current || typeof window === 'undefined') return;
    const findProjectBySlug = (slug: string) => {
      const target = slug.toLowerCase();
      return (
        allProjects.find((p) => getProjectSlug(p) === target) ??
        allProjects.find((p) => p.id.toLowerCase() === target)
      );
    };

    const route = parseAppRoute(window.location.pathname);
    if (route.kind === 'showcase') {
      setActiveView('showcase');
      handledShareLinkRef.current = true;
      return;
    }
    if (route.kind === 'leaderboard') {
      setActiveView('leaderboard');
      handledShareLinkRef.current = true;
      return;
    }
    if (route.kind === 'blog') {
      setActiveView('blog');
      handledShareLinkRef.current = true;
      return;
    }
    if (route.kind === 'blogPost' && route.slug) {
      setActiveBlogSlug(route.slug);
      setActiveView('blogPost');
      handledShareLinkRef.current = true;
      return;
    }
    if (route.kind === 'category' && route.slug) {
      const matchedGenre = availableGenres.find(([g]) => slugify(g) === route.slug)?.[0];
      if (matchedGenre) {
        setActiveView('discover');
        setFilter('Game');
        setSelectedGenre(matchedGenre);
        handledShareLinkRef.current = true;
        return;
      }
    }
    if ((route.kind === 'game' || route.kind === 'app' || route.kind === 'prompt') && route.slug) {
      const match = findProjectBySlug(route.slug);
      if (match) {
        setActiveView('discover');
        setActiveProjectId(match.id);
        handledShareLinkRef.current = true;
        return;
      }
    }

    const params = new URLSearchParams(window.location.search);
    const sharedId =
      params.get('game') || params.get('app') || params.get('project') || params.get('item');
    if (!sharedId) {
      handledShareLinkRef.current = true;
      return;
    }
    const match = allProjects.find((p) => p.id === sharedId) ?? findProjectBySlug(sharedId);
    if (match) {
      handledShareLinkRef.current = true;
      setActiveProjectId(match.id);
    }
  }, [allProjects, availableGenres]);

  // Keep the browser URL synced with clean SEO path when opening a game/app modal
  useEffect(() => {
    if (typeof window === 'undefined' || !activeProject) return;
    const nextPath = getProjectPath(activeProject);
    if (window.location.pathname !== nextPath) {
      window.history.replaceState({}, '', nextPath);
    }
  }, [activeProject]);

  // Dynamic per-page SEO meta tags & accurate JSON-LD
  useEffect(() => {
    if (activeProject) {
      const isGame = activeProject.category === 'Game';
      applyPageMeta({
        title: `${activeProject.title} – Play Free ${isGame ? 'Browser Game' : activeProject.category} | ${SITE_NAME}`,
        description: activeProject.summary || activeProject.description,
        path: getProjectPath(activeProject),
        image:
          activeProject.imageUrl && !activeProject.imageUrl.startsWith('data:')
            ? activeProject.imageUrl
            : undefined,
        jsonLd: buildProjectJsonLd(activeProject),
      });
      return;
    }
    if (activeView === 'blog' || activeView === 'blogPost') {
      // Handled inside BlogPage / BlogArticlePage
      return;
    }
    if (activeView === 'showcase') {
      applyPageMeta({
        title: `Showcase – Discover AI-Built Games, Apps & Tools | ${SITE_NAME}`,
        description:
          'Browse curated games, apps, and dashboards built with AI prompts on the VibeZode Showcase marketplace.',
        path: '/showcase',
        jsonLd: buildCategoryJsonLd('Showcase', '/showcase', allProjects.slice(0, 20)),
      });
      return;
    }
    if (activeView === 'leaderboard') {
      applyPageMeta({
        title: `Leaderboard – Top Free Browser Games & AI Apps | ${SITE_NAME}`,
        description:
          'See the most-played free browser games and AI-built apps ranked on the VibeZode Leaderboard.',
        path: '/leaderboard',
        jsonLd: buildCategoryJsonLd(
          'Leaderboard',
          '/leaderboard',
          [...allProjects].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0)).slice(0, 20)
        ),
      });
      return;
    }
    if (selectedGenre !== 'All' && (filter === 'Game' || filter === 'All')) {
      const catPath = getCategoryPath(selectedGenre);
      applyPageMeta({
        title: `${selectedGenre} Games – Play Free Online | ${SITE_NAME}`,
        description: `Play free ${selectedGenre.toLowerCase()} browser games and explore full AI build prompts on ${SITE_NAME}.`,
        path: catPath,
        jsonLd: buildCategoryJsonLd(`${selectedGenre} Games`, catPath, filteredProjects.slice(0, 20)),
      });
      return;
    }
    applyPageMeta({
      title: DEFAULT_HOME_TITLE,
      description: DEFAULT_HOME_DESCRIPTION,
      path: '/',
      jsonLd: buildHomeJsonLd(),
    });
  }, [activeProject, activeView, selectedGenre, filter, allProjects, filteredProjects]);

  // Respond to back/forward navigation across clean routes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const route = parseAppRoute(window.location.pathname);
      if (route.kind === 'showcase') {
        setActiveProjectId(null);
        setActiveView('showcase');
        return;
      }
      if (route.kind === 'leaderboard') {
        setActiveProjectId(null);
        setActiveView('leaderboard');
        return;
      }
      if (route.kind === 'blog') {
        setActiveProjectId(null);
        setActiveView('blog');
        return;
      }
      if (route.kind === 'blogPost' && route.slug) {
        setActiveProjectId(null);
        setActiveBlogSlug(route.slug);
        setActiveView('blogPost');
        return;
      }
      if (route.kind === 'category' && route.slug) {
        setActiveProjectId(null);
        const matchedGenre = availableGenres.find(([g]) => slugify(g) === route.slug)?.[0];
        if (matchedGenre) {
          setActiveView('discover');
          setFilter('Game');
          setSelectedGenre(matchedGenre);
        }
        return;
      }
      if ((route.kind === 'game' || route.kind === 'app' || route.kind === 'prompt') && route.slug) {
        const match =
          allProjects.find((p) => getProjectSlug(p) === route.slug) ??
          allProjects.find((p) => p.id.toLowerCase() === route.slug);
        if (match) {
          setActiveProjectId(match.id);
          return;
        }
      }
      const params = new URLSearchParams(window.location.search);
      const sharedId =
        params.get('game') || params.get('app') || params.get('project') || params.get('item');
      if (!sharedId) {
        setActiveProjectId(null);
        setActiveView('discover');
        return;
      }
      const match = allProjects.find((p) => p.id === sharedId);
      if (match) setActiveProjectId(match.id);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [allProjects, availableGenres]);

  const featuredApps = useMemo(() => {
    return allProjects
      .filter((p) => (p.category === 'App' || p.category === 'Dashboard') && Boolean(p.imageUrl))
      .sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0) || (b.likes ?? 0) - (a.likes ?? 0))
      .slice(0, 6);
  }, [allProjects]);

  const toggleSave = (id: string) => {
    const isCurrentlySaved = savedIds.includes(id);
    setSavedIds((prev) =>
      isCurrentlySaved ? prev.filter((item) => item !== id) : [...prev, id]
    );

    if (user) {
      if (isCurrentlySaved) {
        void deleteUserBookmark(user.uid, id).catch((err) => {
          console.error('Could not remove bookmark:', err);
        });
      } else {
        void saveUserBookmark(user.uid, id).catch((err) => {
          console.error('Could not save bookmark:', err);
        });
      }
    }
  };

  const toggleLike = (id: string) => {
    setLikedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleCreateSubmission = async (payload: SubmitProjectPayload) => {
    if (!user) throw new Error('Authentication required');
    const id = `sub_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await createSubmission({
      id,
      ownerId: user.uid,
      title: payload.title,
      category: payload.category,
      genre: payload.genre,
      summary: payload.summary,
      prompt: payload.prompt,
      promptWords: payload.promptWords,
      promptSource: payload.promptSource,
      websiteUrl: payload.websiteUrl,
      authorName: payload.authorName,
      coverImageData: payload.coverImageData,
      media: payload.media,
    });

    const newProject = mapSubmissionToProject(
      id,
      {
        ownerId: user.uid,
        title: payload.title,
        category: payload.category,
        ...(payload.genre?.trim() ? { genre: payload.genre.trim().slice(0, 40) } : {}),
        summary: payload.summary,
        prompt: payload.prompt,
        promptWords: payload.promptWords,
        promptSource: payload.promptSource ?? 'creator',
        websiteUrl: payload.websiteUrl,
        authorName: payload.authorName,
        coverImageData: payload.coverImageData,
        media: payload.media,
        isPublic: true,
      },
      allProjects.length + 1
    );
    const stampedProject: ShowcaseProject = {
      ...newProject,
      addedAtMs: Date.now(),
      isNew: true,
    };
    setCommunityProjects((prev) => [stampedProject, ...prev]);
  };

  const handleUpdateProjectImage = async (id: string, dataUrl: string | null) => {
    await updateSubmissionCoverImage(id, dataUrl);
    setCommunityProjects((prev) =>
      prev.map((project) =>
        project.id === id
          ? {
              ...project,
              imageUrl: dataUrl ?? undefined,
              imageAlt: dataUrl ? `${project.title} preview image` : undefined,
            }
          : project
      )
    );
  };

  const clearFeaturedSlotForId = async (projectId: string) => {
    if (!user || !isSiteOwner) return;
    const keys: Array<keyof FeaturedSlotValues> = [
      'slot1Id',
      'slot2Id',
      'slot3Id',
      'slot4Id',
      'slot5Id',
      'appSlot1Id',
      'appSlot2Id',
      'appSlot3Id',
      'appSlot4Id',
      'appSlot5Id',
    ];
    if (!keys.some((k) => featuredPlacements[k] === projectId)) {
      return;
    }
    const nextSlots: FeaturedSlotValues = {
      slot1Id: featuredPlacements.slot1Id === projectId ? '' : featuredPlacements.slot1Id,
      slot2Id: featuredPlacements.slot2Id === projectId ? '' : featuredPlacements.slot2Id,
      slot3Id: featuredPlacements.slot3Id === projectId ? '' : featuredPlacements.slot3Id,
      slot4Id: featuredPlacements.slot4Id === projectId ? '' : featuredPlacements.slot4Id,
      slot5Id: featuredPlacements.slot5Id === projectId ? '' : featuredPlacements.slot5Id,
      appSlot1Id: featuredPlacements.appSlot1Id === projectId ? '' : featuredPlacements.appSlot1Id,
      appSlot2Id: featuredPlacements.appSlot2Id === projectId ? '' : featuredPlacements.appSlot2Id,
      appSlot3Id: featuredPlacements.appSlot3Id === projectId ? '' : featuredPlacements.appSlot3Id,
      appSlot4Id: featuredPlacements.appSlot4Id === projectId ? '' : featuredPlacements.appSlot4Id,
      appSlot5Id: featuredPlacements.appSlot5Id === projectId ? '' : featuredPlacements.appSlot5Id,
    };
    await saveFeaturedPlacements(user, nextSlots);
    setFeaturedPlacements((prev) => ({ ...prev, ...nextSlots }));
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await removeSubmission(id);
      if (user && isSiteOwner) {
        if (catalogOverrides[id]) {
          await deleteCatalogOverride(user, id).catch(() => {});
          setCatalogOverrides((prev) => {
            const next = { ...prev };
            delete next[id];
            return next;
          });
        }
        await clearFeaturedSlotForId(id).catch(() => {});
      }
      setCommunityProjects((prev) => prev.filter((p) => p.id !== id));
      setSavedIds((prev) => prev.filter((item) => item !== id));
      setLikedIds((prev) => prev.filter((item) => item !== id));
      setActiveProjectId(null);
      if (adminEditId === id) setAdminEditId(null);
    } catch (err) {
      console.error('Could not delete submission:', err);
      throw err;
    }
  };

  const handleSaveFeatured = async (slots: FeaturedSlotValues) => {
    if (!user || !isSiteOwner) throw new Error('Verified owner account required.');
    await saveFeaturedPlacements(user, slots);
    setFeaturedPlacements((prev) => ({ ...prev, ...slots }));
  };

  const handleSaveOverride = async (projectId: string, patch: CatalogOverridePatch) => {
    if (!user || !isSiteOwner) throw new Error('Verified owner account required.');
    const saved = await saveCatalogOverride(user, projectId, patch);
    setCatalogOverrides((prev) => ({ ...prev, [projectId]: saved }));
  };

  const handleResetOverride = async (projectId: string) => {
    if (!user || !isSiteOwner) throw new Error('Verified owner account required.');
    await deleteCatalogOverride(user, projectId);
    setCatalogOverrides((prev) => {
      const next = { ...prev };
      delete next[projectId];
      return next;
    });
  };

  const openOwnerPanel = (
    tab: 'featured' | 'manage' | 'add' | 'import' = 'featured',
    projectId?: string
  ) => {
    if (!isSiteOwner) return;
    setAdminTab(tab);
    setAdminEditId(projectId ?? null);
    setAdminOpen(true);
  };

  const handleAdminSetRank = async (slot: RankingSlot, projectId: string) => {
    if (!user || !isSiteOwner) return;
    const hit = allProjects.find((p) => p.id === projectId);
    const isGame = hit ? hit.category === 'Game' : true;
    const gameKeys: Array<keyof FeaturedSlotValues> = [
      'slot1Id',
      'slot2Id',
      'slot3Id',
      'slot4Id',
      'slot5Id',
    ];
    const appKeys: Array<keyof FeaturedSlotValues> = [
      'appSlot1Id',
      'appSlot2Id',
      'appSlot3Id',
      'appSlot4Id',
      'appSlot5Id',
    ];
    const nextSlots: FeaturedSlotValues = {
      slot1Id: featuredPlacements.slot1Id,
      slot2Id: featuredPlacements.slot2Id,
      slot3Id: featuredPlacements.slot3Id,
      slot4Id: featuredPlacements.slot4Id,
      slot5Id: featuredPlacements.slot5Id,
      appSlot1Id: featuredPlacements.appSlot1Id,
      appSlot2Id: featuredPlacements.appSlot2Id,
      appSlot3Id: featuredPlacements.appSlot3Id,
      appSlot4Id: featuredPlacements.appSlot4Id,
      appSlot5Id: featuredPlacements.appSlot5Id,
    };
    const groupKeys = isGame ? gameKeys : appKeys;
    for (const key of groupKeys) {
      if (nextSlots[key] === projectId) nextSlots[key] = '';
    }
    nextSlots[groupKeys[slot - 1]] = projectId;
    try {
      await handleSaveFeatured(nextSlots);
      showToast(
        `Pinned "${hit?.title ?? 'entry'}" as ${isGame ? 'Game' : 'App'} Rank #${slot}.`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update rank.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || !user || !isSiteOwner) return;
    setDeleteBusy(true);
    try {
      const targetId = pendingDelete.id;
      const targetTitle = pendingDelete.title;
      if (pendingDelete.isUserSubmitted) {
        await handleDeleteProject(targetId);
      } else {
        const tombstone = await permanentlyDeleteCatalogEntry(user, targetId);
        setCatalogOverrides((prev) => ({ ...prev, [targetId]: tombstone }));
        await clearFeaturedSlotForId(targetId).catch(() => {});
        setSavedIds((prev) => prev.filter((item) => item !== targetId));
        setLikedIds((prev) => prev.filter((item) => item !== targetId));
        if (activeProjectId === targetId) setActiveProjectId(null);
        if (adminEditId === targetId) setAdminEditId(null);
      }
      showToast(`Permanently deleted "${targetTitle}".`);
      setPendingDelete(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete entry.');
    } finally {
      setDeleteBusy(false);
    }
  };

  // Visual customizer handlers (owner-only)
  const updateDraftConfig = (next: SiteDesignConfig) => {
    setDesignPast((prev) => [...prev.slice(-19), draftDesign]);
    setDesignFuture([]);
    setDraftDesign(next);
    setDesignDirty(true);
    setDesignError('');
    setDesignStatus('');
  };

  const handleBannerOffsetChange = (key: BannerElementKey, offset: { x: number; y: number }) => {
    setDraftDesign((prev) => ({
      ...prev,
      banner: {
        ...prev.banner,
        offsets: {
          ...prev.banner.offsets,
          [key]: offset,
        },
      },
    }));
    setDesignDirty(true);
  };

  const handleUndoDesign = () => {
    setDesignPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setDesignFuture((fut) => [draftDesign, ...fut.slice(0, 19)]);
      setDraftDesign(previous);
      setDesignDirty(true);
      return prev.slice(0, -1);
    });
  };

  const handleRedoDesign = () => {
    setDesignFuture((prev) => {
      if (prev.length === 0) return prev;
      const [next, ...rest] = prev;
      setDesignPast((past) => [...past.slice(-19), draftDesign]);
      setDraftDesign(next);
      setDesignDirty(true);
      return rest;
    });
  };

  const handleResetDesign = () => {
    updateDraftConfig(cloneConfig(DEFAULT_DESIGN_CONFIG));
    setDesignStatus('Reset preview to default styling. Save or Publish to apply.');
  };

  const handleSaveDraftDesign = async () => {
    if (!user || !isSiteOwner) return;
    setDesignSaving(true);
    setDesignError('');
    setDesignStatus('');
    try {
      await saveDraftDesign(user, draftDesign);
      setDesignDirty(false);
      setDesignStatus('Private draft saved.');
      showToast('Design draft saved.');
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not save draft.');
    } finally {
      setDesignSaving(false);
    }
  };

  const handlePublishDesign = async () => {
    if (!user || !isSiteOwner) return;
    setDesignPublishing(true);
    setDesignError('');
    setDesignStatus('');
    try {
      const saved = await publishDesign(user, draftDesign);
      setPublishedDesign(saved);
      setDraftDesign(saved);
      setDesignDirty(false);
      setDesignStatus('Published live for all visitors!');
      showToast('Website design changes published live.');
    } catch (err) {
      setDesignError(err instanceof Error ? err.message : 'Could not publish changes.');
    } finally {
      setDesignPublishing(false);
    }
  };

  const cycleProject = (delta: number) => {
    if (!activeProjectId) return;
    const pool = filteredProjects.length > 0 ? filteredProjects : allProjects;
    const idx = pool.findIndex((p) => p.id === activeProjectId);
    const nextIdx = (idx + delta + pool.length) % pool.length;
    setActiveProjectId(pool[nextIdx].id);
  };

  const centerClickedTab = (el: HTMLButtonElement) => {
    el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  };

  const userFirstName = user?.displayName?.split(' ')[0] || 'Account';
  const userInitial = (user?.displayName?.[0] || user?.email?.[0] || 'U').toUpperCase();

  const filterItems: Array<{
    id: FilterMode;
    label: string;
    count: number;
    icon: typeof Layers;
  }> = [
    { id: 'All', label: 'All Builds', count: filterCounts.All, icon: Layers },
    { id: 'Game', label: 'Games', count: filterCounts.Game, icon: Gamepad2 },
    { id: 'App', label: 'Apps', count: filterCounts.App, icon: LayoutGrid },
    { id: 'Dashboard', label: 'Dashboards', count: filterCounts.Dashboard, icon: LayoutDashboard },
    { id: 'Interactive', label: 'Playable', count: filterCounts.Interactive, icon: Play },
    { id: 'Community', label: 'Community', count: filterCounts.Community, icon: Users },
    { id: 'Saved', label: 'Saved', count: filterCounts.Saved, icon: Bookmark },
  ];

  const showSplitHome =
    filter === 'All' &&
    selectedGenre === 'All' &&
    !selectedToolId &&
    sortMode === 'curated' &&
    !searchQuery.trim() &&
    filteredProjects.some((p) => p.category === 'Game') &&
    filteredProjects.some((p) => p.category !== 'Game');
  const isAppsView = filter === 'App' || filter === 'Dashboard';
  const isAppsOrGames = filter === 'Game' || isAppsView;
  const maxRowCap =
    activeLayout.maxRows > 0 ? activeLayout.maxRows * activeLayout.columns : null;
  const effectiveLatestLimit = isAppsOrGames
    ? visibleCount
    : maxRowCap
      ? Math.min(visibleCount, maxRowCap)
      : visibleCount;
  const latestTotalCount = showSplitHome
    ? filteredProjects.filter((p) => p.category === 'Game').length
    : filteredProjects.length;
  const latestUploads = showSplitHome
    ? filteredProjects.filter((p) => p.category === 'Game').slice(0, effectiveLatestLimit)
    : filteredProjects.slice(0, effectiveLatestLimit);
  const remainingLatestCount = Math.max(0, latestTotalCount - latestUploads.length);
  const canCollapseLatest = isAppsOrGames && visibleCount > 25 && latestTotalCount > 25;
  const moreBuildsAll = showSplitHome
    ? filteredProjects.filter((p) => p.category !== 'Game')
    : [];
  const moreBuilds = moreBuildsAll.slice(0, effectiveLatestLimit);
  const moreBuildsRemaining = moreBuildsAll.length - moreBuilds.length;

  const handleSelectNav = (nextFilter: FilterMode, scrollTarget?: 'top' | 'wall') => {
    setActiveView('discover');
    setFilter(nextFilter);
    if (nextFilter === 'App') {
      setAppSubFilter('all');
    } else if (nextFilter === 'Dashboard') {
      setAppSubFilter('dashboard');
    }
    if (nextFilter !== 'Game' && nextFilter !== 'All') {
      setSelectedGenre('All');
    }
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    if (scrollTarget === 'wall') {
      window.setTimeout(() => {
        document.getElementById('wall')?.scrollIntoView({ behavior: 'smooth' });
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenLeaderboard = () => {
    setActiveView('leaderboard');
    if (typeof window !== 'undefined' && window.location.pathname !== '/leaderboard') {
      window.history.pushState({}, '', '/leaderboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenShowcase = () => {
    setActiveView('showcase');
    if (typeof window !== 'undefined' && window.location.pathname !== '/showcase') {
      window.history.pushState({}, '', '/showcase');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBlog = () => {
    setActiveView('blog');
    if (typeof window !== 'undefined' && window.location.pathname !== '/blog') {
      window.history.pushState({}, '', '/blog');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenBlogPost = (slug: string) => {
    setActiveBlogSlug(slug);
    setActiveView('blogPost');
    if (typeof window !== 'undefined') {
      const next = getBlogPostPath(slug);
      if (window.location.pathname !== next) {
        window.history.pushState({}, '', next);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      style={customPageBg ? { backgroundColor: customPageBg } : undefined}
      className="min-h-screen bg-white dark:bg-[#060913] text-[#0A0F1D] dark:text-[#F1F5F9] flex flex-col transition-colors duration-200"
    >
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-[#010514] border-b border-white/[0.06]">
        <div
          style={containerStyleOverride}
          className={`${SECTION_CONTAINER_CLASS} h-full grid grid-cols-[auto_1fr_auto] items-center gap-2 sm:gap-4`}
        >
          {/* Left: Brand logo */}
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedToolId(null);
              setSelectedGenre('All');
              handleSelectNav('All', 'top');
            }}
            aria-label="Vibezode home"
            className="inline-flex items-center whitespace-nowrap shrink-0 rounded-lg py-1 hover:opacity-90 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
          >
            <BrandLogo variant="dark" />
          </button>

          {/* Center: Clean 3-option navigation (Showcase, Leaderboard, Blog) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center justify-center gap-8 lg:gap-11 text-[14px]"
          >
            <button
              type="button"
              onClick={handleOpenShowcase}
              className={`whitespace-nowrap transition-colors ${
                activeView === 'showcase'
                  ? 'text-white font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              Showcase
            </button>
            <button
              type="button"
              onClick={handleOpenLeaderboard}
              className={`whitespace-nowrap transition-colors ${
                activeView === 'leaderboard'
                  ? 'text-white font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              Leaderboard
            </button>
            <a
              href="/blog"
              onMouseEnter={() => {
                void import('./components/BlogPage');
                void import('./lib/blog').then((m) => m.fetchLiveAiNews(false));
              }}
              onFocus={() => {
                void import('./components/BlogPage');
                void import('./lib/blog').then((m) => m.fetchLiveAiNews(false));
              }}
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                handleOpenBlog();
              }}
              className={`whitespace-nowrap transition-colors ${
                activeView === 'blog' || activeView === 'blogPost'
                  ? 'text-white font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              Blog
            </a>
          </nav>

          {/* Right: Theme toggle + Submit prompt + Avatar */}
          <div className="flex items-center justify-end gap-1.5 sm:gap-3 shrink-0 col-start-3">
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 hover:bg-white/20 text-white/90 hover:text-white ring-1 ring-white/20 transition-colors shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px]" />
              ) : (
                <Moon className="w-3.5 h-3.5 sm:w-[17px] sm:h-[17px]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="md:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white hover:bg-[#F1F5F9] text-[#090D16] text-[11.5px] font-semibold transition-colors whitespace-nowrap shrink-0 shadow-sm"
            >
              <Plus className="w-3 h-3" strokeWidth={2.5} />
              <span>Submit</span>
            </button>

            {isSiteOwner && (
              <>
                {/* Mobile admin: simplified link/website upload only */}
                <button
                  type="button"
                  onClick={() => openOwnerPanel('import')}
                  aria-label="Add game or website URL"
                  title="Add game or website URL"
                  className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#38BDF8]/20 hover:bg-[#38BDF8]/30 text-[#BAE6FD] ring-1 ring-[#7DD3FC]/40 transition-colors shrink-0"
                >
                  <Link2 className="w-3.5 h-3.5" />
                </button>
                {/* Tablet & desktop admin: full customization toolbar */}
                <button
                  type="button"
                  onClick={() => {
                    setDesignStatus('');
                    setDesignError('');
                    setCustomizeDevice(viewportBreakpoint);
                    setCustomizeMode((prev) => !prev);
                  }}
                  aria-label="Customize Website"
                  title="Customize Website"
                  className={`hidden md:inline-flex items-center justify-center h-9 px-3 gap-1.5 rounded-full text-[12px] font-semibold ring-1 transition-colors shrink-0 ${
                    customizeMode
                      ? 'bg-[#38BDF8] text-[#040B1A] ring-[#BAE6FD]'
                      : 'bg-white/12 hover:bg-white/22 text-white ring-white/25'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  <span>Customize</span>
                </button>
              </>
            )}

            {authReady ? (
              user ? (
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  title={`Signed in as ${user.email ?? user.displayName ?? 'user'} — click to sign out`}
                  aria-label="Account menu — sign out"
                  className="inline-flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full ring-2 ring-white/30 hover:ring-white/60 overflow-hidden transition-all shrink-0 bg-white/10 text-white"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={userFirstName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[11px] sm:text-[12px] font-bold">{userInitial}</span>
                  )}
                </button>
              ) : (
                <>
                  {/* Mobile ONLY: icon-only Sign in button */}
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    aria-label={signingIn ? 'Signing in' : 'Sign in'}
                    title={signingIn ? 'Signing in...' : 'Sign in'}
                    className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 disabled:opacity-60 disabled:cursor-wait text-white ring-1 ring-white/25 transition-colors shrink-0"
                  >
                    <LogIn className={`w-3.5 h-3.5 ${signingIn ? 'animate-pulse' : ''}`} />
                  </button>
                  {/* Tablet & Desktop ONLY: text-only Sign in button (Google Auth underneath) */}
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void signInWithGoogle()}
                    className="hidden md:inline-flex items-center justify-center px-4 h-9 rounded-full bg-white/12 hover:bg-white/22 disabled:opacity-60 disabled:cursor-wait text-white text-[13px] font-semibold ring-1 ring-white/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    {signingIn ? 'Signing in...' : 'Sign in'}
                  </button>
                </>
              )
            ) : (
              <span
                aria-hidden="true"
                className="inline-flex w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/10 ring-1 ring-white/20 shrink-0"
              />
            )}
          </div>
        </div>
      </header>

      {authError && (
        <div
          style={containerStyleOverride}
          className={`${SECTION_CONTAINER_CLASS} sticky top-14 sm:top-16 z-40 pt-2 pb-1`}
        >
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 rounded-xl bg-rose-50/95 dark:bg-rose-950/95 backdrop-blur-md border border-rose-200 dark:border-rose-800/60 shadow-lg text-[13px] text-rose-700 dark:text-rose-200"
          >
            <span className="flex-1 min-w-[200px]">{authError}</span>
            <div className="flex items-center gap-2 shrink-0">
              {isTopLevel && authErrorCode !== 'auth/unauthorized-domain' && (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signInWithGoogleRedirect()}
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  Use redirect sign-in
                </button>
              )}
              {!isTopLevel && authErrorCode !== 'auth/unauthorized-domain' && (
                <a
                  href={typeof window !== 'undefined' ? window.location.href : '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[12px] font-semibold transition-colors whitespace-nowrap"
                >
                  Open in new tab
                </a>
              )}
              <button
                type="button"
                onClick={clearAuthError}
                aria-label="Dismiss auth error"
                className="p-1 shrink-0 hover:opacity-75"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main
        id="top"
        style={customPageBg ? { backgroundColor: customPageBg } : undefined}
        className="flex-1 bg-white dark:bg-[#060913] transition-colors duration-200"
      >
        {activeView === 'blog' ? (
          <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-[13px] text-[#64748B]">Loading blog...</div>}>
            <BlogPage
              onGoHome={() => handleSelectNav('All', 'top')}
              onOpenPost={handleOpenBlogPost}
              containerStyle={containerStyleOverride}
            />
          </Suspense>
        ) : activeView === 'blogPost' ? (
          <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-[13px] text-[#64748B]">Loading article...</div>}>
            <BlogArticlePage
              slug={activeBlogSlug}
              projects={allProjects}
              onGoHome={() => handleSelectNav('All', 'top')}
              onOpenBlog={handleOpenBlog}
              onOpenPost={handleOpenBlogPost}
              onOpenProject={(p) => setActiveProjectId(p.id)}
              containerStyle={containerStyleOverride}
            />
          </Suspense>
        ) : activeView === 'leaderboard' ? (
          <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-[13px] text-[#64748B]">Loading leaderboard...</div>}>
            <Leaderboard
              projects={allProjects}
              gameFeaturedIds={gameFeaturedIds}
              appFeaturedIds={appFeaturedIds}
              savedIds={savedIds}
              likedIds={likedIds}
              currentUserUid={user?.uid}
              isSiteOwner={isSiteOwner}
              cardScale={activeLayout.cardScale}
              cardLayout={activeDesign.cards.layout}
              cardDarkOverlay={activeDesign.cards.darkOverlay}
              containerStyle={containerStyleOverride}
              gridStyle={gridStyleOverride}
              onToggleSave={toggleSave}
              onToggleLike={toggleLike}
              onOpenProject={(p) => setActiveProjectId(p.id)}
              onUpdateImage={handleUpdateProjectImage}
              getAdminRank={isSiteOwner ? getAdminRank : undefined}
              onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
              onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
              onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
            />
          </Suspense>
        ) : activeView === 'showcase' ? (
          <Suspense fallback={<div className="min-h-[60vh] flex items-center justify-center text-[13px] text-[#64748B]">Loading showcase...</div>}>
            <ShowcaseSection
              projects={allProjects}
              featuredIds={featuredIds}
              savedIds={savedIds}
              likedIds={likedIds}
              currentUserUid={user?.uid}
              aiIconMode={activeDesign.aiIconMode}
              isSiteOwner={isSiteOwner}
              cardScale={activeLayout.cardScale}
              cardLayout={activeDesign.cards.layout}
              cardDarkOverlay={activeDesign.cards.darkOverlay}
              containerStyle={containerStyleOverride}
              gridStyle={gridStyleOverride}
              onToggleSave={toggleSave}
              onToggleLike={toggleLike}
              onOpenProject={(p) => setActiveProjectId(p.id)}
              onUpdateImage={handleUpdateProjectImage}
              getAdminRank={isSiteOwner ? getAdminRank : undefined}
              onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
              onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
              onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
            />
          </Suspense>
        ) : (
          <>
            <AiToolsHeader
              projects={allProjects}
              sectionMode={filter === 'App' ? 'App' : 'Game'}
              selectedToolId={selectedToolId}
              searchQuery={searchQuery}
              searchInputRef={searchInputRef}
              aiIconMode={activeDesign.aiIconMode}
              bannerText={activeDesign.banner}
              searchConfig={activeDesign.search}
              accentColor={activeDesign.colors.accentColor}
              maxWidthPx={hasCustomLayout ? activeLayout.maxWidth : undefined}
              paddingXPx={hasCustomLayout ? activeLayout.paddingX : undefined}
              customizeMode={isSiteOwner && customizeMode}
              onBannerOffsetChange={handleBannerOffsetChange}
              onSearchChange={(val) => {
                setSearchQuery(val);
                if (activeView !== 'discover' && val.trim()) {
                  setActiveView('discover');
                }
              }}
              onSelectTool={setSelectedToolId}
              onOpenProject={(project) => setActiveProjectId(project.id)}
            />

            {/* Mobile-only AI tools strip displayed on the white section directly above Prompt of the Month */}
            {!searchQuery.trim() && (
              <div
                style={containerStyleOverride}
                className={`md:hidden ${SECTION_CONTAINER_CLASS} pt-3.5 pb-1 space-y-1.5`}
              >
                <div
                  role="group"
                  aria-label="Filter by AI tool"
                  className="grid grid-cols-4 gap-1 min-[390px]:gap-1.5 w-full"
                >
                  {FEATURED_AI_TOOLS.map((tool) => {
                    const active = selectedToolId === tool.id;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          const next = active ? null : tool.id;
                          setSelectedToolId(next);
                          if (next) {
                            document.getElementById('wall')?.scrollIntoView({ behavior: 'smooth' });
                          }
                        }}
                        className={`inline-flex items-center justify-center gap-1 px-1 min-[390px]:px-1.5 py-1.5 rounded-full text-[10.5px] min-[390px]:text-[11px] font-semibold transition-all whitespace-nowrap min-w-0 border ${
                          active
                            ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent shadow-sm'
                            : 'bg-white dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                        }`}
                      >
                        <ToolEmblem
                          id={tool.id}
                          colorMode={activeDesign.aiIconMode}
                          className="w-3 h-3 shrink-0"
                        />
                        <span className="truncate">{tool.name}</span>
                      </button>
                    );
                  })}
                </div>

                {selectedToolId && (
                  <button
                    type="button"
                    onClick={() => setSelectedToolId(null)}
                    className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0284C7] dark:text-[#7DD3FC] whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear filter</span>
                  </button>
                )}
              </div>
            )}

            {!searchQuery.trim() && !selectedToolId && (
              <>
                <ProductOfTheMonth
                  projects={curatedProjects}
                  featuredIds={filter === 'App' ? appFeaturedIds : gameFeaturedIds}
                  sectionMode={filter === 'App' ? 'App' : 'Game'}
                  maxWidthPx={hasCustomLayout ? activeLayout.maxWidth : undefined}
                  paddingXPx={hasCustomLayout ? activeLayout.paddingX : undefined}
                  onOpenProject={(project) => setActiveProjectId(project.id)}
                />
                {!isAppsView && (
                  <div className="hidden sm:block">
                    <FeaturedRankedSection
                      projects={curatedProjects}
                      featuredIds={featuredIds}
                      gameFeaturedIds={gameFeaturedIds}
                      appFeaturedIds={appFeaturedIds}
                      sectionMode="Game"
                      savedIds={savedIds}
                      likedIds={likedIds}
                      currentUserUid={user?.uid}
                      isSiteOwner={isSiteOwner}
                      cardScale={activeLayout.cardScale}
                      cardLayout={activeDesign.cards.layout}
                      cardDarkOverlay={activeDesign.cards.darkOverlay}
                      maxWidthPx={hasCustomLayout ? activeLayout.maxWidth : undefined}
                      paddingXPx={hasCustomLayout ? activeLayout.paddingX : undefined}
                      gridStyle={gridStyleOverride}
                      onToggleSave={toggleSave}
                      onToggleLike={toggleLike}
                      onOpenProject={(project) => setActiveProjectId(project.id)}
                      onUpdateImage={handleUpdateProjectImage}
                      onViewAll={() => {
                        document.getElementById('wall')?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      getAdminRank={isSiteOwner ? getAdminRank : undefined}
                      onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
                      onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
                      onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
                    />
                  </div>
                )}
              </>
            )}

            <section
              id="wall"
              style={
                hasCustomLayout
                  ? {
                      maxWidth: `${activeLayout.maxWidth}px`,
                      paddingLeft: `${activeLayout.paddingX}px`,
                      paddingRight: `${activeLayout.paddingX}px`,
                      paddingTop: `${activeLayout.paddingY}px`,
                      paddingBottom: `${activeLayout.paddingY}px`,
                    }
                  : undefined
              }
              className={`${SECTION_CONTAINER_CLASS} ${SECTION_PADDING_Y_CLASS} scroll-mt-16 space-y-4 md:space-y-6`}
            >
              {!(isSiteOwner && customizeMode) && !searchQuery.trim() && (
                <>
                  {isAppsView ? (
                    <div
                      role="tablist"
                      aria-label="Filter apps by type"
                      className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth"
                    >
                      {(
                        [
                          { id: 'all', label: 'All apps', count: filterCounts.App },
                          { id: 'website', label: 'Website', count: filterCounts.Website },
                          { id: 'dashboard', label: 'Dashboard', count: filterCounts.Dashboard },
                        ] as const
                      ).map((tab) => {
                        const active =
                          filter === 'Dashboard'
                            ? tab.id === 'dashboard'
                            : appSubFilter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={(e) => {
                              setFilter('App');
                              setAppSubFilter(tab.id);
                              setSelectedGenre('All');
                              centerClickedTab(e.currentTarget);
                            }}
                            className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[12.5px] font-semibold border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                              active
                                ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                                : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                            }`}
                          >
                            <span>{tab.label}</span>
                            <span className={active ? 'opacity-75' : 'text-[#64748B] dark:text-[#94A3B8]'}>
                              {tab.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    (filter === 'Game' || selectedGenre !== 'All') &&
                    availableGenres.length > 0 && (
                      <div
                        aria-label="Filter games by genre"
                        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth"
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            setSelectedGenre('All');
                            centerClickedTab(e.currentTarget);
                          }}
                          className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                            selectedGenre === 'All'
                              ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                              : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                          }`}
                        >
                          All genres
                        </button>
                        {availableGenres.map(([genre, count]) => {
                          const active = selectedGenre === genre;
                          const isMarvel = genre === 'Marvel';
                          return (
                            <button
                              key={genre}
                              type="button"
                              onClick={(e) => {
                                setSelectedGenre(genre);
                                centerClickedTab(e.currentTarget);
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-semibold border transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                                active
                                  ? isMarvel
                                    ? 'bg-[#ED1D24] text-white border-[#ED1D24] shadow-[0_6px_18px_-6px_rgba(237,29,36,0.65)]'
                                    : 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                                  : isMarvel
                                    ? 'bg-[#FFF5F5] dark:bg-[#220B0D] text-[#B91C1C] dark:text-[#FCA5A5] border-[#ED1D24]/30 hover:border-[#ED1D24]/70'
                                    : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                              }`}
                            >
                              {isMarvel && (
                                <MarvelIcon className="w-[18px] h-[12px] shrink-0 rounded-[2px]" />
                              )}
                              <span>{genre}</span>
                              <span className={active ? 'opacity-80' : isMarvel ? 'opacity-70' : 'text-[#64748B] dark:text-[#94A3B8]'}>
                                {count}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )
                  )}
                </>
              )}

              {/* Dedicated Marvel Games showcase row inside Home & Games views */}
              {showMarvelShelf && (
                  <div id="marvel-games" className="mb-7 sm:mb-9 scroll-mt-20">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4 mb-3 sm:mb-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <MarvelIcon className="w-8 h-[22px] sm:w-9 sm:h-6 shrink-0 rounded-[4px] shadow-[0_6px_16px_-6px_rgba(237,29,36,0.75)]" />
                        <h2 className={SECTION_HEADING_CLASS}>Marvel Games</h2>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        <span className="text-[12px] sm:text-[12.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {marvelGames.length} builds · Full prompts
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFilter('Game');
                            setSelectedGenre('Marvel');
                            document.getElementById('latest')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                          className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-semibold text-[#DC2626] dark:text-[#F87171] hover:underline whitespace-nowrap"
                        >
                          <span>View all {marvelGames.length}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <ProjectCardGrid
                      projects={marvelGames}
                      keyPrefix="marvel-shelf"
                      savedIds={savedIds}
                      likedIds={likedIds}
                      currentUserUid={user?.uid}
                      isSiteOwner={isSiteOwner}
                      cardScale={activeLayout.cardScale}
                      cardLayout={activeDesign.cards.layout}
                      cardDarkOverlay={activeDesign.cards.darkOverlay}
                      gridStyle={gridStyleOverride}
                      onToggleSave={toggleSave}
                      onToggleLike={toggleLike}
                      onOpen={(p) => setActiveProjectId(p.id)}
                      onUpdateImage={handleUpdateProjectImage}
                      getAdminRank={isSiteOwner ? getAdminRank : undefined}
                      onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
                      onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
                      onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
                    />
                  </div>
                )}

              {filteredProjects.length > 0 ? (
                <div id="latest" className="space-y-5 sm:space-y-7 scroll-mt-20">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 mb-3 sm:mb-4">
                      <h2 className={`${SECTION_HEADING_CLASS} flex items-center gap-2.5`}>
                        {selectedGenre === 'Marvel' && !searchQuery.trim() && (
                          <MarvelIcon className="w-8 h-[22px] sm:w-9 sm:h-6 shrink-0 rounded-[4px] shadow-[0_6px_16px_-6px_rgba(237,29,36,0.75)]" />
                        )}
                        <span>
                          {searchQuery.trim()
                            ? `Search results for "${searchQuery.trim()}"`
                            : showSplitHome
                              ? 'Latest game uploads'
                              : isAppsView
                                ? filter === 'Dashboard' || appSubFilter === 'dashboard'
                                  ? 'Dashboard'
                                  : appSubFilter === 'website'
                                    ? 'Website'
                                    : 'All apps'
                                : selectedGenre !== 'All'
                                  ? `${selectedGenre} games`
                                  : filter === 'All'
                                    ? 'All builds'
                                    : `${filterItems.find((i) => i.id === filter)?.label ?? filter}`}
                        </span>
                      </h2>
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        <span className="text-[12px] sm:text-[12.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          Showing {latestUploads.length}
                          {latestTotalCount > latestUploads.length ? ` of ${latestTotalCount}` : ''}{' '}
                          {latestUploads.length === 1 ? 'build' : 'builds'}
                        </span>
                        {searchQuery.trim() && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0284C7] dark:text-[#7DD3FC] hover:underline whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Clear search</span>
                          </button>
                        )}
                        {showSplitHome && (
                          <button
                            type="button"
                            onClick={() => handleSelectNav('Game', 'wall')}
                            className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-semibold text-[#0A0F1D] dark:text-white hover:underline whitespace-nowrap"
                          >
                            <span>View all {filterCounts.Game} games</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <ProjectCardGrid
                      projects={latestUploads}
                      savedIds={savedIds}
                      likedIds={likedIds}
                      currentUserUid={user?.uid}
                      isSiteOwner={isSiteOwner}
                      cardScale={activeLayout.cardScale}
                      cardLayout={activeDesign.cards.layout}
                      cardDarkOverlay={activeDesign.cards.darkOverlay}
                      gridStyle={gridStyleOverride}
                      onToggleSave={toggleSave}
                      onToggleLike={toggleLike}
                      onOpen={(p) => setActiveProjectId(p.id)}
                      onUpdateImage={handleUpdateProjectImage}
                      getAdminRank={isSiteOwner ? getAdminRank : undefined}
                      onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
                      onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
                      onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
                    />

                    {(remainingLatestCount > 0 || canCollapseLatest) && (
                      <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-3">
                        {remainingLatestCount > 0 && (
                          <button
                            type="button"
                            onClick={() => setVisibleCount(latestTotalCount)}
                            className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-[#090D16] dark:bg-white hover:bg-[#1E293B] dark:hover:bg-[#E0F2FE] text-white dark:text-[#050914] text-[13.5px] font-bold shadow-[0_10px_28px_-10px_rgba(2,10,34,0.4)] transition-all active:scale-95"
                          >
                            <span>
                              Show more{' '}
                              {isAppsView ? 'apps' : filter === 'Game' ? 'games' : 'builds'} (
                              {remainingLatestCount} more)
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                        {canCollapseLatest && (
                          <button
                            type="button"
                            onClick={() => {
                              setVisibleCount(25);
                              document
                                .getElementById('latest')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }}
                            className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[#F1F5F9] hover:bg-[#E2E8F0] dark:bg-white/[0.07] dark:hover:bg-white/[0.14] border border-[#E2E8F0] dark:border-white/[0.15] text-[#0A0F1D] dark:text-white text-[13px] font-semibold transition-colors"
                          >
                            <span>Show less</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {moreBuilds.length > 0 && (
                    <div>
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 mb-3 sm:mb-4">
                        <h2 className={SECTION_HEADING_CLASS}>
                          Apps &amp; dashboards
                        </h2>
                        <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                          <span className="text-[12px] sm:text-[12.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                            Showing {moreBuilds.length} {moreBuilds.length === 1 ? 'build' : 'builds'}
                          </span>
                          {moreBuildsRemaining > 0 && (
                            <button
                              type="button"
                              onClick={() => handleSelectNav('App', 'wall')}
                              className="inline-flex items-center gap-1 text-[12.5px] sm:text-[13px] font-semibold text-[#0A0F1D] dark:text-white hover:underline whitespace-nowrap"
                            >
                              <span>View all {filterCounts.App} apps</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <ProjectCardGrid
                        projects={moreBuilds}
                        savedIds={savedIds}
                        likedIds={likedIds}
                        currentUserUid={user?.uid}
                        isSiteOwner={isSiteOwner}
                        cardScale={activeLayout.cardScale}
                        cardLayout={activeDesign.cards.layout}
                        cardDarkOverlay={activeDesign.cards.darkOverlay}
                        gridStyle={gridStyleOverride}
                        onToggleSave={toggleSave}
                        onToggleLike={toggleLike}
                        onOpen={(p) => setActiveProjectId(p.id)}
                        onUpdateImage={handleUpdateProjectImage}
                        getAdminRank={isSiteOwner ? getAdminRank : undefined}
                        onAdminSetRank={isSiteOwner ? (slot, id) => void handleAdminSetRank(slot, id) : undefined}
                        onAdminEdit={isSiteOwner ? (p) => openOwnerPanel('manage', p.id) : undefined}
                        onAdminDelete={isSiteOwner ? (p) => setPendingDelete(p) : undefined}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl border border-[#E2E8F0] dark:border-white/10 bg-white dark:bg-[#0F172A] px-6 py-16 text-center space-y-3">
                  <h2 className="font-display text-xl font-bold text-[#0A0F1D] dark:text-white">
                    {filter === 'Saved'
                      ? 'No saved builds yet'
                      : filter === 'Community'
                        ? 'No community submissions yet'
                        : 'No builds match your current filters'}
                  </h2>
                  <p className="text-[14px] text-[#64748B] dark:text-[#94A3B8] max-w-md mx-auto">
                    {filter === 'Saved'
                      ? 'Bookmark any build card to keep favorite prompts organized here.'
                      : filter === 'Community'
                        ? 'Submit a website, game, or app link with its prompt to populate this view.'
                        : 'Try broadening your search query or clearing the active filter.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setFilter('All');
                      setSelectedGenre('All');
                      setSelectedToolId(null);
                      setSearchQuery('');
                    }}
                    className="mt-1 px-5 py-2.5 text-[13px] font-bold rounded-full bg-[#090D16] dark:bg-white hover:bg-[#1E293B] dark:hover:bg-[#E2E8F0] text-white dark:text-[#090D16] transition-all"
                  >
                    Show all builds
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {activeView === 'discover' && (
        <Suspense fallback={null}>
          <BlogHomeSection
            limit={4}
            topic={filter === 'App' || filter === 'Dashboard' ? 'apps' : 'games'}
            heading={
              filter === 'App' || filter === 'Dashboard'
                ? 'Latest App Stories'
                : 'Latest Game Stories'
            }
            onOpenBlog={handleOpenBlog}
            onOpenPost={handleOpenBlogPost}
            containerStyle={containerStyleOverride}
          />
        </Suspense>
      )}

      <footer className="relative border-t border-[#E2E8F0] dark:border-white/10 pt-8 pb-28 sm:pt-10 sm:pb-24 bg-[#F8FAFC] dark:bg-[#040914] transition-colors duration-200 overflow-hidden">
        {/* Subtle top electric-blue hairline glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#38BDF8]/45 to-transparent"
        />

        <div
          style={containerStyleOverride}
          className={SECTION_CONTAINER_CLASS}
        >
          {/* Showcase view: Clean dark blue & golden gradient Submit & Showcase banner */}
          {activeView === 'showcase' && (
            <div className="pb-8 mb-7 border-b border-[#E2E8F0] dark:border-white/[0.08]">
              <div className="relative overflow-hidden rounded-3xl border border-[#F59E0B]/30 bg-gradient-to-br from-[#060E24] via-[#0A193A] to-[#1E170A] text-white shadow-[0_24px_60px_-24px_rgba(6,14,36,0.68),0_0_36px_-20px_rgba(245,158,11,0.28)]">
                {/* Top golden hairline sheen */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#FCD34D]/75 to-transparent"
                />
                {/* Soft ambient blue & gold lighting */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-28 -left-24 w-80 h-80 rounded-full bg-[#1D4ED8]/18 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-28 right-1/4 w-80 h-80 rounded-full bg-[#F59E0B]/16 blur-3xl"
                />

                <div className="relative z-10 p-6 sm:p-9 lg:p-11 grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(310px,0.85fr)] gap-8 lg:gap-10 items-center">
                  {/* Left: Clean copy & golden Reserve Slot CTA */}
                  <div className="max-w-[520px]">
                    <p className="text-[11.5px] font-bold uppercase tracking-[0.16em] text-[#FCD34D]">
                      Featured Spotlight
                    </p>

                    <h2 className="mt-2.5 font-display text-[1.95rem] sm:text-[2.45rem] lg:text-[2.75rem] font-extrabold tracking-[-0.035em] leading-[1.08] text-white text-balance">
                      Submit &amp; Showcase{' '}
                      <span className="bg-gradient-to-r from-[#FDE68A] via-[#FBBF24] to-[#F59E0B] bg-clip-text text-transparent">
                        Your Product
                      </span>
                    </h2>

                    <p className="mt-4 text-[15px] sm:text-[16px] leading-[1.6] text-white/80">
                      Put your game, app, or dashboard in front of builders and players who discover, play, and bookmark builds straight from the feed — complete with the prompt behind it.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-medium text-white/75">
                      <span>01. Send email</span>
                      <span aria-hidden="true" className="text-[#FBBF24]/70">·</span>
                      <span>02. Quick review</span>
                      <span aria-hidden="true" className="text-[#FBBF24]/70">·</span>
                      <span>03. Live for 30 days</span>
                    </div>

                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          setShowcaseEmailCopied(false);
                          setShowcaseEmailOpen(true);
                        }}
                        className="group inline-flex items-center justify-center gap-2.5 px-6 sm:px-7 py-3.5 rounded-full bg-gradient-to-r from-[#FDE68A] via-[#F59E0B] to-[#D97706] hover:from-[#FEF08A] hover:via-[#FBBF24] hover:to-[#F59E0B] text-[#090D16] text-[14px] font-extrabold transition-all duration-200 active:scale-[0.98] shadow-[0_12px_30px_-8px_rgba(245,158,11,0.55),inset_0_1px_0.5px_rgba(255,255,255,0.65)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FDE68A] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07112B] cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-4 h-4 shrink-0 text-[#090D16]" />
                        <span>Reserve Slot — $19</span>
                        <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>
                      <span className="text-[12.5px] font-medium text-[#FDE68A]/80">
                        One-time · No renewal
                      </span>
                    </div>
                  </div>

                  {/* Right: Clean interactive 3D tilt Feature Slot card */}
                  <div className="flex justify-center lg:justify-end">
                    <TiltShowcaseCard className="w-full max-w-[336px] rounded-[24px] border border-[#F59E0B]/30 bg-gradient-to-b from-[#0E1B36]/95 to-[#091224]/98 p-5 sm:p-6 shadow-[0_24px_55px_-20px_rgba(0,0,0,0.65),inset_0_1px_0.5px_rgba(253,230,138,0.22)]">
                      <div className="flex flex-col">
                        <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
                          <span className="text-[13.5px] font-bold text-white tracking-[-0.01em]">
                            Feature Slot
                          </span>
                          <span className="text-[12px] font-bold text-[#FCD34D]">
                            30 Days
                          </span>
                        </div>

                        <div className="mt-4 rounded-2xl border border-[#F59E0B]/25 bg-gradient-to-br from-[#F59E0B]/18 via-[#F59E0B]/10 to-transparent p-4 text-center">
                          <div className="font-display text-[2.8rem] font-extrabold tracking-[-0.045em] leading-none tabular-nums bg-gradient-to-b from-[#FEF08A] via-[#FBBF24] to-[#D97706] bg-clip-text text-transparent">
                            $19
                          </div>
                          <div className="mt-1.5 text-[12px] font-medium text-white/75">
                            one-time · no renewal
                          </div>
                        </div>

                        <ul className="mt-4 space-y-2.5 text-[12.5px] font-medium text-white/85">
                          {[
                            'Pinned spotlight seat in Showcase',
                            'Featured card placement & mark',
                            'Direct outbound link to your site',
                            'Full prompt & creator credit shown',
                          ].map((perk) => (
                            <li key={perk} className="flex items-start gap-2.5">
                              <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#F59E0B]/20 shrink-0">
                                <Check
                                  className="w-2.5 h-2.5 text-[#FCD34D]"
                                  strokeWidth={3}
                                />
                              </span>
                              <span>{perk}</span>
                            </li>
                          ))}
                        </ul>

                        <p className="mt-4 pt-3 border-t border-white/[0.08] text-center text-[11.5px] text-white/55">
                          Booked personally via email · Fast reply
                        </p>
                      </div>
                    </TiltShowcaseCard>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Brand & links row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4 text-[12.5px] text-[#64748B] dark:text-[#94A3B8]">
            <div className="flex flex-wrap items-center gap-4">
              <BrandLogo compact variant="auto" />
              <span>© 2026 Vibezode</span>
            </div>
            <div className="flex flex-wrap items-center gap-5 font-medium">
              <a
                href="/category/arcade"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleSelectNav('Game', 'wall');
                }}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Games
              </a>
              <a
                href="/showcase"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleSelectNav('App', 'wall');
                }}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Apps
              </a>
              <a
                href="/showcase"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleSelectNav('Dashboard', 'wall');
                }}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Dashboards
              </a>
              <a
                href="/leaderboard"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleOpenLeaderboard();
                }}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Leaderboard
              </a>
              <a
                href="/blog"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  handleOpenBlog();
                }}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Blog
              </a>
              <button
                type="button"
                onClick={() => setSubmitOpen(true)}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Submit prompt
              </button>
            </div>
          </div>

          {/* Social media handles row */}
          <div className="mt-6 pt-5 border-t border-[#E2E8F0]/80 dark:border-white/[0.07] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#64748B] dark:text-[#94A3B8]">
            <span className="font-semibold text-[#334155] dark:text-[#CBD5E1]">
              Follow Vibezode
            </span>
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {[
                {
                  name: 'YouTube',
                  handle: '@vibezode',
                  href: 'https://www.youtube.com/@vibezode',
                  hoverClass: 'hover:text-[#FF0000] dark:hover:text-[#FF4D4D] hover:border-[#FF0000]/35',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814ZM9.545 15.568V8.432L15.818 12l-6.273 3.568Z" />
                    </svg>
                  ),
                },
                {
                  name: 'Instagram',
                  handle: '@vibezode',
                  href: 'https://www.instagram.com/vibezode',
                  hoverClass: 'hover:text-[#E1306C] dark:hover:text-[#F472B6] hover:border-[#E1306C]/35',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069ZM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" />
                    </svg>
                  ),
                },
                {
                  name: 'Facebook',
                  handle: '@vibezode',
                  href: 'https://www.facebook.com/vibezode',
                  hoverClass: 'hover:text-[#1877F2] dark:hover:text-[#60A5FA] hover:border-[#1877F2]/35',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073Z" />
                    </svg>
                  ),
                },
                {
                  name: 'X',
                  handle: '@vibezode',
                  href: 'https://x.com/vibezode',
                  hoverClass: 'hover:text-[#0A0F1D] dark:hover:text-white hover:border-[#0A0F1D]/30 dark:hover:border-white/30',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 shrink-0 fill-current" aria-hidden="true">
                      <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />
                    </svg>
                  ),
                },
                {
                  name: 'LinkedIn',
                  handle: 'Vibezode',
                  href: 'https://www.linkedin.com/company/vibezode',
                  hoverClass: 'hover:text-[#0A66C2] dark:hover:text-[#60A5FA] hover:border-[#0A66C2]/35',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286ZM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065Zm1.782 13.019H3.555V9h3.564v11.452ZM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003Z" />
                    </svg>
                  ),
                },
                {
                  name: 'TikTok',
                  handle: '@vibezode',
                  href: 'https://www.tiktok.com/@vibezode',
                  hoverClass: 'hover:text-[#0A0F1D] dark:hover:text-[#25F4EE] hover:border-[#0A0F1D]/30 dark:hover:border-[#25F4EE]/40',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07Z" />
                    </svg>
                  ),
                },
                {
                  name: 'Discord',
                  handle: 'Vibezode',
                  href: 'https://discord.gg/vibezode',
                  hoverClass: 'hover:text-[#5865F2] dark:hover:text-[#818CF8] hover:border-[#5865F2]/35',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
                    </svg>
                  ),
                },
                {
                  name: 'GitHub',
                  handle: 'vibezode',
                  href: 'https://github.com/vibezode',
                  hoverClass: 'hover:text-[#0A0F1D] dark:hover:text-white hover:border-[#0A0F1D]/30 dark:hover:border-white/30',
                  icon: (
                    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0 fill-current" aria-hidden="true">
                      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                    </svg>
                  ),
                },
              ].map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${social.name} (${social.handle})`}
                  title={`${social.name} · ${social.handle}`}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/[0.04] border border-[#E2E8F0] dark:border-white/[0.1] text-[12px] font-medium text-[#475569] dark:text-[#CBD5E1] transition-colors whitespace-nowrap ${social.hoverClass}`}
                >
                  {social.icon}
                  <span>{social.name}</span>
                </a>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Glassmorphism bottom bar matching banner theme across all views */}
      <BottomDock
        activeView={activeView === 'blog' || activeView === 'blogPost' ? 'discover' : activeView}
        activeFilter={filter}
        savedCount={savedIds.length}
        onSelectFilter={(next) => handleSelectNav(next, 'top')}
        onOpenShowcase={handleOpenShowcase}
        onOpenLeaderboard={handleOpenLeaderboard}
        onOpenSubmit={() => setSubmitOpen(true)}
      />

      {activeProject && (
        <Suspense fallback={null}>
          <ProjectModal
            project={activeProject}
            isSaved={savedIds.includes(activeProject.id)}
            canDelete={Boolean(
              activeProject.isUserSubmitted &&
                user &&
                (activeProject.ownerId === user.uid || isSiteOwner)
            )}
            isOwner={isSiteOwner}
            onClose={() => {
              setActiveProjectId(null);
              if (typeof window !== 'undefined') {
                const route = parseAppRoute(window.location.pathname);
                if (route.kind === 'game' || route.kind === 'app' || route.kind === 'prompt') {
                  window.history.replaceState({}, '', '/');
                }
              }
            }}
            onPrev={() => cycleProject(-1)}
            onNext={() => cycleProject(1)}
            onToggleSave={toggleSave}
            onDelete={(id) =>
              void handleDeleteProject(id).catch((err) =>
                showToast(err instanceof Error ? err.message : 'Could not delete entry.')
              )
            }
            onUpdateImage={handleUpdateProjectImage}
            onShare={(p) => showToast(`Share link copied for ${p.title}!`)}
            onOwnerEdit={(id) => {
              setActiveProjectId(null);
              openOwnerPanel('manage', id);
            }}
            onOwnerDelete={(p) => {
              setActiveProjectId(null);
              setPendingDelete(p);
            }}
          />
        </Suspense>
      )}

      {submitOpen && (
        <Suspense fallback={null}>
          <SubmitPromptModal
            isOpen={submitOpen}
            onClose={() => setSubmitOpen(false)}
            onSubmit={handleCreateSubmission}
          />
        </Suspense>
      )}

      {isSiteOwner && adminOpen && (
        <Suspense fallback={null}>
          <AdminPanelModal
            isOpen={adminOpen}
            user={user}
            projects={allProjects}
            rawProjects={adminRawProjects}
            overrides={catalogOverrides}
            featured={featuredPlacements}
            designConfig={publishedDesign}
            initialProjectId={adminEditId}
            initialTab={adminTab}
            onClose={() => setAdminOpen(false)}
            onSaveFeatured={handleSaveFeatured}
            onSaveOverride={handleSaveOverride}
            onResetOverride={handleResetOverride}
            onDeleteSubmission={handleDeleteProject}
            onRequestDelete={(project) => setPendingDelete(project)}
            onCreateEntry={handleCreateSubmission}
            onSaveLayoutSettings={async (nextConfig) => {
              if (!user || !isSiteOwner) {
                throw new Error('Only the verified site owner can update layout settings.');
              }
              const saved = await publishDesign(user, nextConfig);
              setPublishedDesign(saved);
              setDraftDesign(saved);
              setDesignDirty(false);
              showToast('Padding settings published live.');
            }}
            onOpenCustomizer={() => {
              setAdminOpen(false);
              setDesignStatus('');
              setDesignError('');
              setCustomizeDevice(viewportBreakpoint);
              setCustomizeMode(true);
            }}
          />
        </Suspense>
      )}

      {isSiteOwner && customizeMode && (
        <Suspense fallback={null}>
          <CustomizeEditorPanel
            isOwner={isSiteOwner}
            config={draftDesign}
            activeDevice={customizeDevice}
            canUndo={designPast.length > 0}
            canRedo={designFuture.length > 0}
            saving={designSaving}
            publishing={designPublishing}
            dirty={designDirty}
            statusMessage={designStatus}
            errorMessage={designError}
            onChangeDevice={setCustomizeDevice}
            onChangeConfig={updateDraftConfig}
            onUndo={handleUndoDesign}
            onRedo={handleRedoDesign}
            onReset={handleResetDesign}
            onSaveDraft={() => void handleSaveDraftDesign()}
            onPublish={() => void handlePublishDesign()}
            onOpenAdminPanel={() => {
              setCustomizeMode(false);
              openOwnerPanel('manage');
            }}
            onClose={() => setCustomizeMode(false)}
          />
        </Suspense>
      )}

      {/* Owner-only inline delete confirmation dialog */}
      {isSiteOwner && pendingDelete && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => !deleteBusy && setPendingDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#081020] text-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-400/35 text-rose-300 shrink-0">
                <Trash2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h3 id="confirm-delete-title" className="font-display text-lg font-bold">
                  Permanently delete &ldquo;{pendingDelete.title}&rdquo;?
                </h3>
                <p className="text-[13px] text-[#94A3B8] mt-1 leading-relaxed">
                  This permanently deletes the entry from the site, leaderboard, showcase, featured slots, and admin catalog.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-[13px] font-semibold transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteBusy}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[13px] font-bold transition-colors disabled:opacity-50"
              >
                {deleteBusy ? 'Deleting...' : 'Delete permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Showcase Slot Email Purchase Popup */}
      {showcaseEmailOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="showcase-email-modal-title"
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={() => setShowcaseEmailOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-white/[0.11] bg-[#050A14] text-white p-6 shadow-2xl space-y-5 overflow-hidden"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
            />

            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.12] text-[#7DD3FC] shrink-0">
                  <Mail className="w-5 h-5" />
                </span>
                <div>
                  <h3
                    id="showcase-email-modal-title"
                    className="font-display text-[19px] font-bold leading-tight text-white"
                  >
                    Email to Reserve Showcase Slot
                  </h3>
                  <p className="text-[13px] text-[#94A3B8] mt-1 leading-relaxed">
                    Payments aren&apos;t processed online. Send an email to reserve your 30-day Featured Showcase slot ($19).
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowcaseEmailOpen(false)}
                aria-label="Close popup"
                className="p-1.5 rounded-lg text-[#94A3B8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl border border-white/[0.1] bg-white/[0.035] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#64748B]">
                  Send email to
                </p>
                <p className="text-[14px] font-semibold text-white truncate mt-0.5 select-all">
                  {OWNER_EMAIL}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard
                    .writeText(OWNER_EMAIL)
                    .then(() => {
                      setShowcaseEmailCopied(true);
                      window.setTimeout(() => setShowcaseEmailCopied(false), 2000);
                    })
                    .catch(() => setShowcaseEmailCopied(false));
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-[12px] font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showcaseEmailCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#34D399]" />
                    <span className="text-[#34D399]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="showcase-inquiry-product"
                className="block text-[12px] font-medium text-[#CBD5E1]"
              >
                Your product name or URL{' '}
                <span className="text-[#64748B] font-normal">(optional)</span>
              </label>
              <input
                id="showcase-inquiry-product"
                type="text"
                value={showcaseProductInput}
                onChange={(e) => setShowcaseProductInput(e.target.value)}
                placeholder="e.g. Neon Drift — https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/[0.12] text-[13.5px] text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#7DD3FC]/55 transition-colors"
              />
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowcaseEmailOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.13] text-[13px] font-semibold text-[#E2E8F0] transition-colors cursor-pointer"
              >
                Close
              </button>
              <a
                href={`mailto:${OWNER_EMAIL}?subject=${encodeURIComponent(
                  'Vibezode Showcase Slot Purchase ($19)'
                )}&body=${encodeURIComponent(
                  `Hi Vibezode team,\n\nI would like to purchase a 30-day Featured Showcase slot ($19).\n${
                    showcaseProductInput.trim()
                      ? `\nProduct / URL: ${showcaseProductInput.trim()}\n`
                      : '\nProduct Name / URL: \n'
                  }\nPlease share the payment and submission instructions.\n\nThanks!`
                )}`}
                className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#E2E8F0] text-[#050A14] text-[13px] font-bold transition-all"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>Open Email App</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Brief floating status toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[65] px-4 py-2.5 rounded-full bg-[#061024]/92 backdrop-blur-xl border border-white/20 text-white text-[12.5px] font-semibold shadow-2xl whitespace-nowrap"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
}
