import { useState } from 'react';
import {
  ChevronRight,
  Image as ImageIcon,
  LayoutGrid,
  Monitor,
  Moon,
  Redo2,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  SquareStack,
  Sun,
  Tablet,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  cloneConfig,
  DEFAULT_DESIGN_CONFIG,
  validateDesignConfigForPublish,
  type AiIconColorMode,
  type BannerAlign,
  type CardLayoutMode,
  type DeviceBreakpoint,
  type DeviceLayoutConfig,
  type SiteDesignConfig,
} from '../lib/designConfig';

interface CustomizeEditorPanelProps {
  isOwner: boolean;
  config: SiteDesignConfig;
  activeDevice: DeviceBreakpoint;
  canUndo: boolean;
  canRedo: boolean;
  saving: boolean;
  publishing: boolean;
  dirty: boolean;
  statusMessage?: string;
  errorMessage?: string;
  onChangeDevice: (device: DeviceBreakpoint) => void;
  onChangeConfig: (next: SiteDesignConfig) => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onSaveDraft: () => void;
  onPublish: () => void;
  onOpenAdminPanel?: () => void;
  onClose: () => void;
}

type EditorTab = 'layout' | 'banner' | 'cards';

const DEVICES: Array<{ id: DeviceBreakpoint; label: string; icon: typeof Monitor }> = [
  { id: 'desktop', label: 'Desktop', icon: Monitor },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'mobile', label: 'Mobile', icon: Smartphone },
];

export function CustomizeEditorPanel({
  isOwner,
  config,
  activeDevice,
  canUndo,
  canRedo,
  saving,
  publishing,
  dirty,
  statusMessage,
  errorMessage,
  onChangeDevice,
  onChangeConfig,
  onUndo,
  onRedo,
  onReset,
  onSaveDraft,
  onPublish,
  onOpenAdminPanel,
  onClose,
}: CustomizeEditorPanelProps) {
  const [tab, setTab] = useState<EditorTab>('layout');
  const [drawerOpen, setDrawerOpen] = useState(true);

  // Strict owner guard: never mount for non-owners
  if (!isOwner) return null;

  const deviceLayout = config.layouts[activeDevice];
  const validationError = validateDesignConfigForPublish(config);

  const updateLayout = <K extends keyof DeviceLayoutConfig>(key: K, value: DeviceLayoutConfig[K]) => {
    onChangeConfig({
      ...config,
      layouts: {
        ...config.layouts,
        [activeDevice]: {
          ...config.layouts[activeDevice],
          [key]: value,
        },
      },
    });
  };

  const updateBanner = <K extends keyof SiteDesignConfig['banner']>(
    key: K,
    value: SiteDesignConfig['banner'][K]
  ) => {
    onChangeConfig({
      ...config,
      banner: {
        ...config.banner,
        [key]: value,
      },
    });
  };

  const updateSearch = <K extends keyof SiteDesignConfig['search']>(
    key: K,
    value: SiteDesignConfig['search'][K]
  ) => {
    onChangeConfig({
      ...config,
      search: {
        ...config.search,
        [key]: value,
      },
    });
  };

  const updateCards = <K extends keyof SiteDesignConfig['cards']>(
    key: K,
    value: SiteDesignConfig['cards'][K]
  ) => {
    onChangeConfig({
      ...config,
      cards: {
        ...config.cards,
        [key]: value,
      },
    });
  };

  const resetOffsets = () => {
    onChangeConfig({
      ...config,
      banner: {
        ...config.banner,
        offsets: cloneConfig(DEFAULT_DESIGN_CONFIG.banner.offsets),
      },
      search: {
        ...config.search,
        offsetX: 0,
        offsetY: 0,
      },
    });
  };

  const maxCols = activeDevice === 'mobile' ? 3 : activeDevice === 'tablet' ? 5 : 6;

  return (
    <>
      {/* Top floating editor toolbar (desktop & tablet only; mobile uses simplified link upload) */}
      <div
        role="region"
        aria-label="Website customizer toolbar"
        className="hidden md:flex fixed top-16 sm:top-[70px] left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-4xl rounded-2xl border border-white/25 bg-[#061024]/88 backdrop-blur-2xl shadow-[0_20px_50px_-14px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.3)] px-3 py-2 text-white flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#38BDF8]/20 border border-[#7DD3FC]/40 text-[#BAE6FD] text-[11.5px] font-bold whitespace-nowrap">
            Customize Mode
          </span>
          {dirty && (
            <span className="text-[11px] font-medium text-[#FDE68A] whitespace-nowrap">
              Unsaved edits
            </span>
          )}
          <div className="hidden sm:flex items-center gap-1 ml-1 pl-2 border-l border-white/15">
            {DEVICES.map((d) => {
              const Icon = d.icon;
              const active = activeDevice === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChangeDevice(d.id)}
                  aria-label={`Edit ${d.label} layout`}
                  title={`${d.label} layout`}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-semibold transition-colors ${
                    active ? 'bg-white text-[#061024]' : 'text-white/75 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">{d.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo"
            aria-label="Undo change"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo"
            aria-label="Redo change"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 disabled:opacity-35 transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            title="Reset all design settings to default"
            aria-label="Reset design settings"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            disabled={saving || publishing}
            onClick={onSaveDraft}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/14 hover:bg-white/24 border border-white/20 text-[12px] font-semibold transition-colors disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{saving ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={saving || publishing || Boolean(validationError)}
            onClick={onPublish}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-[#E2E8F0] text-[#061024] text-[12px] font-bold transition-colors disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{publishing ? 'Publishing...' : 'Publish'}</span>
          </button>

          {onOpenAdminPanel && (
            <button
              type="button"
              onClick={onOpenAdminPanel}
              title="Manage all games, apps, featured slots, and submissions"
              aria-label="Manage Catalog"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/14 hover:bg-white/24 border border-white/20 text-[12px] font-semibold transition-colors"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catalog</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            title={drawerOpen ? 'Hide inspector' : 'Show inspector'}
            aria-label={drawerOpen ? 'Hide customizer drawer' : 'Show customizer drawer'}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Customize Mode"
            title="Exit Customize Mode"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/40 text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {(statusMessage || errorMessage || validationError) && (
          <div className="w-full text-[11.5px] pt-1 border-t border-white/10 flex items-center justify-between gap-2">
            {errorMessage || validationError ? (
              <span className="text-rose-300 font-medium">{errorMessage || validationError}</span>
            ) : (
              <span className="text-emerald-300 font-medium">{statusMessage}</span>
            )}
          </div>
        )}
      </div>

      {/* Collapsible right inspector drawer (desktop & tablet only) */}
      {drawerOpen && (
        <aside
          aria-label="Customize website settings"
          className="hidden md:flex fixed top-[128px] sm:top-[132px] left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-3 z-50 w-[calc(100vw-1.5rem)] sm:w-[320px] max-h-[calc(100dvh-215px)] flex-col rounded-2xl border border-white/22 bg-[#061024]/92 backdrop-blur-2xl text-white shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] overflow-hidden"
        >
          <div className="flex items-center justify-between px-3 py-2.5 border-b border-white/10 bg-white/[0.04]">
            <div className="flex items-center gap-1">
              {[
                { id: 'layout' as EditorTab, label: 'Layout', icon: SlidersHorizontal },
                { id: 'banner' as EditorTab, label: 'Banner', icon: Type },
                { id: 'cards' as EditorTab, label: 'Cards', icon: SquareStack },
              ].map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold transition-colors ${
                      active ? 'bg-white text-[#061024]' : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Collapse drawer"
              className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 text-[12px]">
            {tab === 'layout' && (
              <div className="space-y-3.5">
                <div className="flex sm:hidden items-center gap-1 pb-2 border-b border-white/10">
                  {DEVICES.map((d) => {
                    const Icon = d.icon;
                    const active = activeDevice === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => onChangeDevice(d.id)}
                        className={`flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold ${
                          active ? 'bg-white text-[#061024]' : 'bg-white/10 text-white/80'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{d.label}</span>
                      </button>
                    );
                  })}
                </div>

                {onOpenAdminPanel && (
                  <button
                    type="button"
                    onClick={onOpenAdminPanel}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#38BDF8]/18 hover:bg-[#38BDF8]/28 border border-[#7DD3FC]/35 text-[#BAE6FD] text-[12px] font-semibold transition-colors"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Manage Catalog &amp; Featured Slots</span>
                  </button>
                )}

                <p className="text-[11px] text-[#94A3B8]">
                  Editing <strong className="text-white capitalize">{activeDevice}</strong> layout rules.
                </p>

                <RangeControl
                  label="Cards per row"
                  value={deviceLayout.columns}
                  min={1}
                  max={maxCols}
                  step={1}
                  unit=""
                  onChange={(v) => updateLayout('columns', v)}
                />
                <RangeControl
                  label="Max rows (0 = all)"
                  value={deviceLayout.maxRows}
                  min={0}
                  max={12}
                  step={1}
                  unit={deviceLayout.maxRows === 0 ? ' (all)' : ''}
                  onChange={(v) => updateLayout('maxRows', v)}
                />
                <div className="space-y-1.5">
                  <RangeControl
                    label="Side padding"
                    value={deviceLayout.paddingX}
                    min={0}
                    max={160}
                    step={2}
                    unit="px"
                    onChange={(v) => updateLayout('paddingX', v)}
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      activeDevice === 'mobile'
                        ? [
                            { label: 'Compact', value: 8 },
                            { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.mobile.paddingX },
                            { label: 'Wide', value: 24 },
                          ]
                        : activeDevice === 'tablet'
                          ? [
                              { label: 'Compact', value: 12 },
                              { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.tablet.paddingX },
                              { label: 'Wide', value: 36 },
                            ]
                          : [
                              { label: 'Compact', value: 20 },
                              { label: 'Default', value: DEFAULT_DESIGN_CONFIG.layouts.desktop.paddingX },
                              { label: 'Wide', value: 80 },
                            ]
                    ).map((preset) => {
                      const active = deviceLayout.paddingX === preset.value;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => updateLayout('paddingX', preset.value)}
                          className={`py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-[#38BDF8]/25 border-[#7DD3FC] text-white'
                              : 'bg-white/[0.04] border-white/12 text-white/75 hover:bg-white/[0.1] hover:text-white'
                          }`}
                        >
                          {preset.label} ({preset.value}px)
                        </button>
                      );
                    })}
                  </div>
                </div>
                <RangeControl
                  label="Section vertical padding"
                  value={deviceLayout.paddingY}
                  min={4}
                  max={64}
                  step={2}
                  unit="px"
                  onChange={(v) => updateLayout('paddingY', v)}
                />
                <RangeControl
                  label="Max page width"
                  value={deviceLayout.maxWidth}
                  min={activeDevice === 'mobile' ? 600 : 1024}
                  max={2400}
                  step={20}
                  unit="px"
                  onChange={(v) => updateLayout('maxWidth', v)}
                />
                <RangeControl
                  label="Card gap"
                  value={deviceLayout.cardGap}
                  min={8}
                  max={36}
                  step={2}
                  unit="px"
                  onChange={(v) => updateLayout('cardGap', v)}
                />
                <RangeControl
                  label="Row spacing"
                  value={deviceLayout.rowGap}
                  min={8}
                  max={48}
                  step={2}
                  unit="px"
                  onChange={(v) => updateLayout('rowGap', v)}
                />
                <RangeControl
                  label="Card scale"
                  value={deviceLayout.cardScale}
                  min={0.85}
                  max={1.15}
                  step={0.02}
                  unit="×"
                  onChange={(v) => updateLayout('cardScale', v)}
                />
              </div>
            )}

            {tab === 'banner' && (
              <div className="space-y-3">
                <p className="text-[11px] text-[#94A3B8]">
                  Tip: drag the heading, search bar, or AI tools row directly in the banner to reposition.
                </p>

                <label className="block space-y-1">
                  <span className="text-white/80 font-semibold">Heading line 1</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={config.banner.headingLine1}
                    onChange={(e) => updateBanner('headingLine1', e.target.value)}
                    className="w-full h-8 px-2.5 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-white/80 font-semibold">Line 2 prefix</span>
                    <input
                      type="text"
                      maxLength={40}
                      value={config.banner.headingLine2Prefix}
                      onChange={(e) => updateBanner('headingLine2Prefix', e.target.value)}
                      className="w-full h-8 px-2 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-white/80 font-semibold">Accent word</span>
                    <input
                      type="text"
                      maxLength={30}
                      value={config.banner.headingAccentWord}
                      onChange={(e) => updateBanner('headingAccentWord', e.target.value)}
                      className="w-full h-8 px-2 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px] focus:outline-none focus:border-[#38BDF8]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-white/80 font-semibold">Subheading (optional)</span>
                  <textarea
                    rows={2}
                    maxLength={180}
                    value={config.banner.subheading}
                    onChange={(e) => updateBanner('subheading', e.target.value)}
                    placeholder="Short subtitle beneath headline..."
                    className="w-full p-2 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px] focus:outline-none focus:border-[#38BDF8]"
                  />
                </label>

                <RangeControl
                  label="Headline scale"
                  value={config.banner.fontSizeScale}
                  min={0.8}
                  max={1.25}
                  step={0.05}
                  unit="×"
                  onChange={(v) => updateBanner('fontSizeScale', v)}
                />

                <div className="grid grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-white/80 font-semibold">Weight</span>
                    <select
                      value={config.banner.fontWeight}
                      onChange={(e) => updateBanner('fontWeight', e.target.value as '700' | '800' | '900')}
                      className="w-full h-8 px-2 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px]"
                    >
                      <option value="700">Bold (700)</option>
                      <option value="800">ExtraBold (800)</option>
                      <option value="900">Black (900)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-white/80 font-semibold">Align</span>
                    <select
                      value={config.banner.align}
                      onChange={(e) => updateBanner('align', e.target.value as BannerAlign)}
                      className="w-full h-8 px-2 rounded-lg bg-[#040914] border border-white/15 text-white text-[12px]"
                    >
                      <option value="left">Left</option>
                      <option value="center">Center</option>
                      <option value="right">Right</option>
                    </select>
                  </label>
                </div>

                <div className="pt-2 border-t border-white/10 space-y-2.5">
                  <span className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#7DD3FC]">
                    Search bar
                  </span>
                  <RangeControl
                    label="Width"
                    value={config.search.widthPercent}
                    min={60}
                    max={100}
                    step={2}
                    unit="%"
                    onChange={(v) => updateSearch('widthPercent', v)}
                  />
                  <RangeControl
                    label="Height"
                    value={config.search.heightPx}
                    min={40}
                    max={64}
                    step={2}
                    unit="px"
                    onChange={(v) => updateSearch('heightPx', v)}
                  />
                  <RangeControl
                    label="Offset X"
                    value={config.search.offsetX}
                    min={-160}
                    max={160}
                    step={4}
                    unit="px"
                    onChange={(v) => updateSearch('offsetX', v)}
                  />
                  <RangeControl
                    label="Offset Y"
                    value={config.search.offsetY}
                    min={-60}
                    max={60}
                    step={4}
                    unit="px"
                    onChange={(v) => updateSearch('offsetY', v)}
                  />
                </div>

                <button
                  type="button"
                  onClick={resetOffsets}
                  className="w-full py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[11.5px] font-semibold text-white transition-colors"
                >
                  Reset dragged positions
                </button>
              </div>
            )}

            {tab === 'cards' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <span className="text-white/85 font-semibold block">Card layout</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        {
                          id: 'standard' as CardLayoutMode,
                          label: 'Standard',
                          desc: 'Clean split image & info',
                          icon: LayoutGrid,
                        },
                        {
                          id: 'full-bleed' as CardLayoutMode,
                          label: 'Full-Bleed',
                          desc: 'Details overlaid on image',
                          icon: ImageIcon,
                        },
                      ] as const
                    ).map((opt) => {
                      const active = config.cards.layout === opt.id;
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateCards('layout', opt.id)}
                          aria-pressed={active}
                          className={`group flex flex-col gap-2 p-2.5 rounded-xl border text-left transition-all ${
                            active
                              ? 'bg-[#38BDF8]/18 border-[#7DD3FC] text-white shadow-[0_0_0_1px_rgba(125,211,252,0.35)]'
                              : 'bg-white/[0.04] border-white/12 text-white/80 hover:bg-white/[0.08] hover:border-white/25'
                          }`}
                        >
                          {/* Mini card layout schematic */}
                          <div className="w-full aspect-[16/11] rounded-lg overflow-hidden border border-white/15 flex flex-col relative bg-[#0B162E]">
                            {opt.id === 'standard' ? (
                              <>
                                <div className="flex-1 bg-gradient-to-br from-[#38BDF8]/55 via-[#1D4ED8]/45 to-[#0F172A]" />
                                <div
                                  className={`h-[26%] px-1.5 flex items-center justify-between gap-1 ${
                                    config.cards.darkOverlay ? 'bg-[#070D1A]' : 'bg-white/95'
                                  }`}
                                >
                                  <span
                                    className={`block h-1 w-1/2 rounded-full ${
                                      config.cards.darkOverlay ? 'bg-white/85' : 'bg-[#0F172A]/80'
                                    }`}
                                  />
                                  <span className="flex items-center gap-0.5 shrink-0">
                                    <span
                                      className={`block w-1.5 h-1.5 rounded-full ${
                                        config.cards.darkOverlay ? 'bg-white/55' : 'bg-[#64748B]/70'
                                      }`}
                                    />
                                    <span
                                      className={`block w-1.5 h-1.5 rounded-full ${
                                        config.cards.darkOverlay ? 'bg-rose-300/75' : 'bg-rose-400/75'
                                      }`}
                                    />
                                  </span>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="absolute inset-0 bg-gradient-to-br from-[#38BDF8]/65 via-[#1E3A8A]/65 to-[#090D16]" />
                                <div
                                  className={`absolute inset-0 ${
                                    config.cards.darkOverlay
                                      ? 'bg-gradient-to-t from-black/95 via-black/45 to-transparent'
                                      : 'bg-gradient-to-t from-[#060C1A]/85 via-[#060C1A]/20 to-transparent'
                                  }`}
                                />
                                <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1">
                                  <span className="block h-1 w-1/2 rounded-full bg-white/95" />
                                  <span className="flex items-center gap-0.5 shrink-0">
                                    <span className="block w-1.5 h-1.5 rounded-full bg-white/75" />
                                    <span className="block w-1.5 h-1.5 rounded-full bg-rose-300/85" />
                                  </span>
                                </div>
                              </>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1 text-[11.5px] font-bold">
                              <Icon className="w-3 h-3 text-[#7DD3FC]" />
                              <span>{opt.label}</span>
                            </div>
                            <p className="text-[10.5px] text-white/60 leading-tight mt-0.5">
                              {opt.desc}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Dark Content / Overlay Theme toggle */}
                <div className="pt-3 border-t border-white/10">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.cards.darkOverlay}
                    onClick={() => updateCards('darkOverlay', !config.cards.darkOverlay)}
                    className={`w-full flex items-center justify-between gap-3 p-3 rounded-xl border transition-colors text-left ${
                      config.cards.darkOverlay
                        ? 'bg-[#070D1A] border-[#7DD3FC]/60 text-white'
                        : 'bg-white/[0.04] border-white/12 text-white/85 hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`inline-flex items-center justify-center w-8 h-8 rounded-lg shrink-0 ${
                          config.cards.darkOverlay
                            ? 'bg-[#38BDF8]/20 text-[#7DD3FC]'
                            : 'bg-white/10 text-white/70'
                        }`}
                      >
                        {config.cards.darkOverlay ? (
                          <Moon className="w-4 h-4" />
                        ) : (
                          <Sun className="w-4 h-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <span className="block text-[12px] font-semibold">
                          Dark content &amp; overlay
                        </span>
                        <span className="block text-[10.5px] text-white/60 leading-snug">
                          {config.cards.layout === 'full-bleed'
                            ? 'Deeper dark scrim for crisp contrast'
                            : 'Sleek dark card footer in all themes'}
                        </span>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${
                        config.cards.darkOverlay ? 'bg-[#38BDF8]' : 'bg-white/20'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow transform transition-transform mt-0.5 ${
                          config.cards.darkOverlay ? 'translate-x-4.5' : 'translate-x-0.5'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-1.5">
                  <span className="text-white/80 font-semibold block">AI tool icons</span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['brand', 'white', 'black'] as AiIconColorMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onChangeConfig({ ...config, aiIconMode: mode })}
                        className={`py-1.5 rounded-lg text-[11.5px] font-semibold capitalize border transition-colors ${
                          config.aiIconMode === mode
                            ? 'bg-white text-[#061024] border-white'
                            : 'bg-white/5 text-white/80 border-white/15 hover:bg-white/15'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block space-y-1">
      <div className="flex items-center justify-between text-[11.5px]">
        <span className="text-white/85 font-medium">{label}</span>
        <span className="font-mono tabular-nums text-[#7DD3FC]">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#38BDF8] h-1.5 rounded-lg bg-white/15 cursor-pointer"
      />
    </label>
  );
}
