import { useEffect, useMemo, useRef, useState } from 'react';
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
  DEFAULT_DESIGN_CONFIG,
  fetchDraftDesign,
  fetchPublishedDesign,
  publishDesign,
  saveDraftDesign,
  type BannerElementKey,
  type DeviceBreakpoint,
  type SiteDesignConfig,
} from './lib/designConfig';
import { useAuth } from './context/AuthContext';
import { BrandLogo } from './components/BrandLogo';
import { BottomDock } from './components/BottomDock';
import {
  ProjectCardGrid,
  SECTION_CONTAINER_CLASS,
  SECTION_HEADING_CLASS,
  SECTION_PADDING_Y_CLASS,
} from './components/SectionLayout';
import { AiToolsHeader, FEATURED_AI_TOOLS, ToolEmblem } from './components/AiToolsHeader';
import { ProductOfTheMonth } from './components/ProductOfTheMonth';
import { FeaturedRankedSection } from './components/FeaturedRankedSection';
import { Leaderboard } from './components/Leaderboard';
import { ShowcaseSection } from './components/ShowcaseSection';
import { TiltShowcaseCard } from './components/TiltShowcaseCard';
import { ProjectModal } from './components/ProjectModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { CustomizeEditorPanel } from './components/CustomizeEditorPanel';
import {
  SubmitPromptModal,
  type SubmitProjectPayload,
} from './components/SubmitPromptModal';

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
  const { user, authReady, authError, signInWithGoogle, signOutUser, clearAuthError } = useAuth();
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const loadMoreSentinelRef = useRef<HTMLDivElement | null>(null);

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
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LIKED_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [activeView, setActiveView] = useState<'discover' | 'showcase' | 'leaderboard'>('discover');
  const [filter, setFilter] = useState<FilterMode>('Game');
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const [sortMode, setSortMode] = useState<SortMode>('curated');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(40);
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

  // Design customization state (published loaded for everyone; draft strictly owner-only)
  const [publishedDesign, setPublishedDesign] = useState<SiteDesignConfig>(() =>
    structuredClone(DEFAULT_DESIGN_CONFIG)
  );
  const [draftDesign, setDraftDesign] = useState<SiteDesignConfig>(() =>
    structuredClone(DEFAULT_DESIGN_CONFIG)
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
    setVisibleCount(40);
  }, [filter, selectedGenre, selectedToolId, sortMode, searchQuery]);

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
      if (next) merged.push(next);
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

  const featuredIds = useMemo(() => {
    const pinned = [...gameFeaturedIds, ...appFeaturedIds];
    return pinned.length > 0 ? pinned : ['bumshi-bharat-express'];
  }, [gameFeaturedIds, appFeaturedIds]);

  const getAdminRank = (project: ShowcaseProject): RankingSlot | null =>
    getAdminRankForProject(featuredPlacements, project);

  // Curated placements pinned to slots #1–#5 WITHOUT modifying real plays/likes counts
  const curatedProjects = useMemo(
    () =>
      applyFeaturedPlacements(allProjects, {
        ...featuredPlacements,
        slot1Id: featuredPlacements.slot1Id || (gameFeaturedIds[0] ?? 'bumshi-bharat-express'),
      }),
    [allProjects, featuredPlacements, gameFeaturedIds]
  );

  const filterCounts = useMemo(
    () => ({
      All: allProjects.length,
      Game: allProjects.filter((p) => p.category === 'Game').length,
      App: allProjects.filter((p) => p.category === 'App' || p.category === 'Dashboard').length,
      Dashboard: allProjects.filter((p) => p.category === 'Dashboard').length,
      Interactive: allProjects.filter((p) => Boolean(p.demoKey)).length,
      Community: allProjects.filter((p) => Boolean(p.isUserSubmitted)).length,
      Saved: savedIds.length,
    }),
    [allProjects, savedIds.length]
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
        if (p.genre) {
          counts.set(p.genre, (counts.get(p.genre) ?? 0) + 1);
        }
        if (p.genre !== 'Indian Games' && p.tags?.includes('Indian Games')) {
          counts.set('Indian Games', (counts.get('Indian Games') ?? 0) + 1);
        }
      }
    }
    return [...counts.entries()].sort((a, b) => {
      if (!isAppsView) {
        if (a[0] === 'Indian Games') return -1;
        if (b[0] === 'Indian Games') return 1;
      }
      return b[1] - a[1] || a[0].localeCompare(b[0]);
    });
  }, [allProjects, filter]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allProjects.filter((project) => {
      if (filter === 'Saved' && !savedIds.includes(project.id)) return false;
      if (filter === 'Interactive' && !project.demoKey) return false;
      if (filter === 'Community' && !project.isUserSubmitted) return false;
      if (filter === 'App') {
        if (project.category !== 'App' && project.category !== 'Dashboard') return false;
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
        (filter === 'Game' || filter === 'App' || filter === 'Dashboard' || filter === 'All')
      ) {
        if (selectedGenre === 'Indian Games') {
          if (project.genre !== 'Indian Games' && !project.tags?.includes('Indian Games')) {
            return false;
          }
        } else if (project.genre !== selectedGenre) {
          return false;
        }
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

    if (sortMode === 'popular') {
      return [...list].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));
    }
    if (sortMode === 'shortest') {
      return [...list].sort((a, b) => a.promptWords - b.promptWords);
    }
    if (sortMode === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (filter === 'App' || filter === 'Dashboard') {
      return [...list].sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0));
    }
    return list;
  }, [allProjects, filter, selectedGenre, selectedToolId, savedIds, searchQuery, sortMode]);

  const activeProject = useMemo(
    () => allProjects.find((p) => p.id === activeProjectId) ?? null,
    [allProjects, activeProjectId]
  );

  // Auto-open a shared game or app when its redirect parameter is present in the URL
  const handledShareLinkRef = useRef(false);
  useEffect(() => {
    if (handledShareLinkRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const sharedId =
      params.get('game') || params.get('app') || params.get('project') || params.get('item');
    if (!sharedId) {
      handledShareLinkRef.current = true;
      return;
    }
    const match = allProjects.find((p) => p.id === sharedId);
    if (match) {
      handledShareLinkRef.current = true;
      setActiveProjectId(match.id);
    }
  }, [allProjects]);

  // Keep the browser URL synced with the currently open card popup so copying either URL works
  useEffect(() => {
    if (typeof window === 'undefined' || !activeProject) return;
    const url = new URL(window.location.href);
    const paramKey = activeProject.category === 'Game' ? 'game' : 'app';
    url.searchParams.delete('game');
    url.searchParams.delete('app');
    url.searchParams.delete('project');
    url.searchParams.delete('item');
    url.searchParams.set(paramKey, activeProject.id);
    if (url.toString() !== window.location.href) {
      window.history.replaceState({}, '', url.toString());
    }
  }, [activeProject]);

  // Respond to back/forward navigation between shared item links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      const sharedId =
        params.get('game') || params.get('app') || params.get('project') || params.get('item');
      if (!sharedId) {
        setActiveProjectId(null);
        return;
      }
      const match = allProjects.find((p) => p.id === sharedId);
      if (match) setActiveProjectId(match.id);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [allProjects]);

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
    setCommunityProjects((prev) => [newProject, ...prev]);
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
    updateDraftConfig(structuredClone(DEFAULT_DESIGN_CONFIG));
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
  const maxRowCap =
    activeLayout.maxRows > 0 ? activeLayout.maxRows * activeLayout.columns : null;
  const effectiveLatestLimit = maxRowCap ? Math.min(visibleCount, maxRowCap) : visibleCount;
  const latestTotalCount = showSplitHome
    ? filteredProjects.filter((p) => p.category === 'Game').length
    : filteredProjects.length;
  const latestUploads = showSplitHome
    ? filteredProjects.filter((p) => p.category === 'Game').slice(0, effectiveLatestLimit)
    : filteredProjects.slice(0, effectiveLatestLimit);
  const hasMoreUploads = latestTotalCount > effectiveLatestLimit && !maxRowCap;
  const remainingCount = latestTotalCount - effectiveLatestLimit;
  const moreBuildsAll = showSplitHome
    ? filteredProjects.filter((p) => p.category !== 'Game')
    : [];
  const moreBuilds = moreBuildsAll.slice(0, effectiveLatestLimit);
  const moreBuildsRemaining = moreBuildsAll.length - moreBuilds.length;

  useEffect(() => {
    if (activeView !== 'discover' || showSplitHome || !hasMoreUploads) return;
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisibleCount((prev) => prev + 40);
        }
      },
      { rootMargin: '420px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeView, showSplitHome, hasMoreUploads, latestUploads.length]);

  const handleSelectNav = (nextFilter: FilterMode, scrollTarget?: 'top' | 'wall') => {
    setActiveView('discover');
    setFilter(nextFilter);
    if (nextFilter !== 'Game' && nextFilter !== 'All') {
      setSelectedGenre('All');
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
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenShowcase = () => {
    setActiveView('showcase');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div
      style={customPageBg ? { backgroundColor: customPageBg } : undefined}
      className="min-h-screen bg-white dark:bg-[#060913] text-[#0A0F1D] dark:text-[#F1F5F9] flex flex-col transition-colors duration-200"
    >
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 h-14 sm:h-16 bg-[#010514]/95 backdrop-blur-md">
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

          {/* Center: Clean 3-option navigation (Discover, Showcase, Leaderboard) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center justify-center gap-8 lg:gap-11 text-[14px]"
          >
            <button
              type="button"
              onClick={() => {
                setSelectedToolId(null);
                setSelectedGenre('All');
                handleSelectNav('All', 'top');
              }}
              className={`whitespace-nowrap transition-colors ${
                activeView === 'discover'
                  ? 'text-white font-semibold'
                  : 'text-white/75 hover:text-white font-medium'
              }`}
            >
              Discover
            </button>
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
                    onClick={() => void signInWithGoogle()}
                    aria-label="Sign in"
                    title="Sign in"
                    className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/12 hover:bg-white/22 text-white ring-1 ring-white/25 transition-colors shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                  </button>
                  {/* Tablet & Desktop ONLY: text-only Sign in button (Google Auth underneath) */}
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="hidden md:inline-flex items-center justify-center px-4 h-9 rounded-full bg-white/12 hover:bg-white/22 text-white text-[13px] font-semibold ring-1 ring-white/25 transition-colors whitespace-nowrap shrink-0"
                  >
                    Sign in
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
          className={`${SECTION_CONTAINER_CLASS} pt-4`}
        >
          <div
            role="alert"
            className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800/60 text-[13px] text-rose-700 dark:text-rose-200"
          >
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss auth error"
              className="p-1 hover:opacity-75"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      <main
        id="top"
        style={customPageBg ? { backgroundColor: customPageBg } : undefined}
        className="flex-1 bg-white dark:bg-[#060913] transition-colors duration-200"
      >
        {activeView === 'leaderboard' ? (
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
        ) : activeView === 'showcase' ? (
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
                role="group"
                aria-label="Filter by AI tool"
                className={`md:hidden ${SECTION_CONTAINER_CLASS} pt-3.5 pb-1 flex items-center justify-start gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar`}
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
                      className={`inline-flex items-center justify-center gap-1 px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full text-[11.5px] sm:text-[13px] font-semibold transition-all whitespace-nowrap shrink-0 border ${
                        active
                          ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent shadow-sm'
                          : 'bg-white dark:bg-[#0F172A] text-[#1E293B] dark:text-[#E2E8F0] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                      }`}
                    >
                      <ToolEmblem
                        id={tool.id}
                        colorMode={activeDesign.aiIconMode}
                        className="w-3 h-3 sm:w-[15px] sm:h-[15px] shrink-0"
                      />
                      <span>{tool.name}</span>
                    </button>
                  );
                })}

                {selectedToolId && (
                  <button
                    type="button"
                    onClick={() => setSelectedToolId(null)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-[11.5px] font-semibold text-[#0284C7] dark:text-[#7DD3FC] whitespace-nowrap shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear</span>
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
                <div className="hidden sm:block">
                  <FeaturedRankedSection
                    projects={curatedProjects}
                    featuredIds={featuredIds}
                    gameFeaturedIds={gameFeaturedIds}
                    appFeaturedIds={appFeaturedIds}
                    sectionMode={filter === 'App' ? 'App' : 'Game'}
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
                  {(filter === 'Game' ||
                    filter === 'App' ||
                    filter === 'Dashboard' ||
                    selectedGenre !== 'All') &&
                    availableGenres.length > 0 && (
                    <div
                      aria-label={
                        filter === 'App' || filter === 'Dashboard'
                          ? 'Filter apps by segment'
                          : 'Filter games by genre'
                      }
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
                        {filter === 'App' || filter === 'Dashboard' ? 'All segments' : 'All genres'}
                      </button>
                      {availableGenres.map(([genre, count]) => {
                        const active = selectedGenre === genre;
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
                                ? 'bg-[#090D16] dark:bg-white text-white dark:text-[#090D16] border-transparent'
                                : 'bg-white dark:bg-[#0F172A] text-[#334155] dark:text-[#CBD5E1] border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35'
                            }`}
                          >
                            <span>{genre}</span>
                            <span className={active ? 'opacity-75' : 'text-[#64748B] dark:text-[#94A3B8]'}>
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {filteredProjects.length > 0 ? (
                <div id="latest" className="space-y-5 sm:space-y-7 scroll-mt-20">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 mb-3 sm:mb-4">
                      <h2 className={SECTION_HEADING_CLASS}>
                        {searchQuery.trim()
                          ? `Search results for "${searchQuery.trim()}"`
                          : showSplitHome
                            ? 'Latest game uploads'
                            : selectedGenre !== 'All'
                              ? `${selectedGenre} ${filter === 'App' || filter === 'Dashboard' ? 'apps' : 'games'}`
                              : filter === 'All'
                                ? 'All builds'
                                : `${filterItems.find((i) => i.id === filter)?.label ?? filter}`}
                      </h2>
                      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 shrink-0">
                        <span className="text-[12px] sm:text-[12.5px] text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          Showing {latestUploads.length}{' '}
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

                    {hasMoreUploads && (
                      showSplitHome ? (
                        <div className="mt-5 sm:mt-6 flex flex-col items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setVisibleCount((c) => c + 40)}
                            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white dark:bg-[#0F172A] border border-[#E2E8F0] dark:border-white/15 hover:border-[#090D16]/40 dark:hover:border-white/35 text-[#090D16] dark:text-white text-[13.5px] font-semibold transition-all shadow-sm hover:shadow-md"
                          >
                            <span>
                              Show more ({Math.min(40, remainingCount)} of {remainingCount} left)
                            </span>
                          </button>
                        </div>
                      ) : (
                        <div
                          ref={loadMoreSentinelRef}
                          className="mt-6 py-4 flex items-center justify-center gap-2 text-[13px] font-medium text-[#64748B] dark:text-[#94A3B8]"
                        >
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-full border-2 border-[#CBD5E1] dark:border-white/20 border-t-[#0284C7] dark:border-t-[#7DD3FC] animate-spin"
                          />
                          <span>Loading more builds…</span>
                        </div>
                      )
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
          {/* Showcase view: Refined dark-theme Submit & Showcase Your Product section */}
          {activeView === 'showcase' && (
            <div className="pb-8 mb-7 border-b border-[#E2E8F0] dark:border-white/[0.08]">
              <div className="relative overflow-hidden rounded-3xl border border-white/[0.09] bg-[#050A14] text-white shadow-[0_28px_70px_-28px_rgba(2,6,23,0.85)]">
                {/* Delicate architectural dot-grid backdrop faded softly toward edges */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-45 [background-image:radial-gradient(rgba(148,163,184,0.22)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_75%_80%_at_25%_30%,black_25%,transparent_100%)]"
                />
                {/* Restrained cool atmospheric rim light */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-28 -left-20 w-80 h-80 rounded-full bg-[#38BDF8]/[0.09] blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-28 right-10 w-80 h-80 rounded-full bg-[#6366F1]/[0.07] blur-3xl"
                />

                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1.35fr)_370px] items-stretch gap-6 lg:gap-8 p-6 sm:p-8 lg:p-10">
                  {/* Left: Editorial headline, copy & clean 3-step hairline rail */}
                  <div className="flex flex-col justify-between gap-8 lg:pr-2">
                    <div className="space-y-4">
                      <h2 className="font-display text-[1.95rem] sm:text-[2.55rem] lg:text-[2.75rem] font-extrabold tracking-[-0.04em] leading-[1.06] text-white max-w-[540px] pt-1">
                        Submit &amp; Showcase{' '}
                        <span className="text-[#94A3B8] font-semibold">Your Product</span>
                      </h2>

                      <p className="text-[14.5px] sm:text-[15.5px] leading-relaxed text-[#94A3B8] max-w-[500px]">
                        Put your game, app, or dashboard in front of builders and players who discover, play, and bookmark builds straight from the feed—complete with the prompt behind it.
                      </p>
                    </div>

                    {/* Refined 3-step hairline row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-white/[0.08]">
                      {[
                        {
                          step: '01',
                          title: 'Send an email',
                          desc: 'Share your product link, cover visual, and prompt.',
                        },
                        {
                          step: '02',
                          title: 'Confirm your slot',
                          desc: 'Quick review to lock in your 30-day featured placement.',
                        },
                        {
                          step: '03',
                          title: 'Go live',
                          desc: 'Appear at the top of Showcase for makers to explore.',
                        },
                      ].map((item) => (
                        <div key={item.step} className="space-y-1.5">
                          <span className="block font-mono text-[10.5px] font-semibold tracking-[0.14em] text-[#64748B]">
                            {item.step}
                          </span>
                          <h3 className="text-[13.5px] font-semibold text-white leading-snug">
                            {item.title}
                          </h3>
                          <p className="text-[12.5px] leading-relaxed text-[#94A3B8]">
                            {item.desc}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Right: Interactive 3D tilt slot card */}
                  <TiltShowcaseCard className="h-full rounded-2xl border border-white/[0.12] hover:border-[#F5C542]/45 bg-gradient-to-b from-white/[0.06] to-white/[0.02] backdrop-blur-md p-6 sm:p-7 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_20px_50px_-24px_rgba(0,0,0,0.75)] hover:shadow-[inset_0_1px_0_rgba(254,240,138,0.22),0_28px_60px_-24px_rgba(245,197,66,0.22)]">
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-5 border-b border-white/[0.08]">
                        <span className="text-[13.5px] font-bold text-[#F5C542] tracking-tight">
                          Feature Slot (30 Days)
                        </span>
                      </div>

                      <div className="mt-5 flex items-baseline gap-2.5">
                        <span className="font-display text-[3.1rem] font-extrabold tracking-[-0.045em] leading-none text-white tabular-nums">
                          $19
                        </span>
                        <span className="text-[12.5px] text-[#94A3B8]">
                          one-time · no renewal
                        </span>
                      </div>

                      <ul className="mt-6 space-y-3 text-[13px] text-[#CBD5E1]">
                        {[
                          'Pinned spotlight seat in Showcase',
                          'Featured card placement & badge',
                          'Direct outbound link to your site',
                          'Prompt & creator credit displayed',
                        ].map((perk) => (
                          <li key={perk} className="flex items-start gap-2.5">
                            <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 rounded-full bg-white/[0.07] border border-white/[0.12] shrink-0">
                              <Check
                                className="w-2.5 h-2.5 text-[#7DD3FC]"
                                strokeWidth={3}
                              />
                            </span>
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-7 space-y-3">
                      <button
                        type="button"
                        onClick={() => {
                          setShowcaseEmailCopied(false);
                          setShowcaseEmailOpen(true);
                        }}
                        className="group w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#0B1220] hover:bg-[#111C33] border border-[#F5C542]/45 hover:border-[#F5C542]/80 text-[#F5C542] text-[13.5px] font-bold transition-all active:scale-[0.98] shadow-[0_10px_28px_-14px_rgba(245,197,66,0.3)] cursor-pointer"
                      >
                        <Mail className="w-4 h-4 shrink-0" />
                        <span>Reserve Slot $19</span>
                        <ArrowRight className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5" />
                      </button>

                      <p className="text-center text-[11.5px] text-[#64748B]">
                        Booked personally via email · Quick reply
                      </p>
                    </div>
                  </TiltShowcaseCard>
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
              <button
                type="button"
                onClick={() => handleSelectNav('Game', 'wall')}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Games
              </button>
              <button
                type="button"
                onClick={() => handleSelectNav('App', 'wall')}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Apps
              </button>
              <button
                type="button"
                onClick={() => handleSelectNav('Dashboard', 'wall')}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Dashboards
              </button>
              <button
                type="button"
                onClick={handleOpenLeaderboard}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Leaderboard
              </button>
              <button
                type="button"
                onClick={() => setSubmitOpen(true)}
                className="hover:text-[#0A0F1D] dark:hover:text-white transition-colors"
              >
                Submit prompt
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* Glassmorphism bottom bar matching banner theme across all views */}
      <BottomDock
        activeView={activeView}
        activeFilter={filter}
        savedCount={savedIds.length}
        onSelectFilter={(next) => handleSelectNav(next, 'top')}
        onOpenShowcase={handleOpenShowcase}
        onOpenLeaderboard={handleOpenLeaderboard}
        onOpenSubmit={() => setSubmitOpen(true)}
      />

      <ProjectModal
        project={activeProject}
        isSaved={activeProject ? savedIds.includes(activeProject.id) : false}
        canDelete={Boolean(
          activeProject?.isUserSubmitted &&
            user &&
            (activeProject.ownerId === user.uid || isSiteOwner)
        )}
        isOwner={isSiteOwner}
        onClose={() => {
          setActiveProjectId(null);
          if (typeof window !== 'undefined') {
            const url = new URL(window.location.href);
            if (
              url.searchParams.has('game') ||
              url.searchParams.has('app') ||
              url.searchParams.has('project') ||
              url.searchParams.has('item')
            ) {
              url.searchParams.delete('game');
              url.searchParams.delete('app');
              url.searchParams.delete('project');
              url.searchParams.delete('item');
              window.history.replaceState({}, '', url.toString());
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

      <SubmitPromptModal
        isOpen={submitOpen}
        onClose={() => setSubmitOpen(false)}
        onSubmit={handleCreateSubmission}
      />

      {isSiteOwner && (
        <AdminPanelModal
          isOpen={adminOpen}
          user={user}
          projects={allProjects}
          rawProjects={adminRawProjects}
          overrides={catalogOverrides}
          featured={featuredPlacements}
          initialProjectId={adminEditId}
          initialTab={adminTab}
          onClose={() => setAdminOpen(false)}
          onSaveFeatured={handleSaveFeatured}
          onSaveOverride={handleSaveOverride}
          onResetOverride={handleResetOverride}
          onDeleteSubmission={handleDeleteProject}
          onRequestDelete={(project) => setPendingDelete(project)}
          onCreateEntry={handleCreateSubmission}
        />
      )}

      {isSiteOwner && customizeMode && (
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
