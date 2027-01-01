import {
  LayoutGrid,
  Monitor,
  Redo2,
  RotateCcw,
  Smartphone,
  Tablet,
  Undo2,
  X,
} from 'lucide-react';
import {
  DEFAULT_DESIGN_CONFIG,
  validateDesignConfigForPublish,
  type DeviceBreakpoint,
  type DeviceLayoutConfig,
  type DockStyleMode,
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

const DEVICES: Array<{ id: DeviceBreakpoint; label: string; icon: typeof Monitor }> = [
  { id: 'mobile', label: 'iPhone', icon: Smartphone },
  { id: 'tablet', label: 'Tablet', icon: Tablet },
  { id: 'desktop', label: 'Desktop', icon: Monitor },
];

const DOCK_STYLES: Array<{ id: DockStyleMode; label: string }> = [
  { id: 'liquid', label: 'Glass' },
  { id: 'clear', label: 'Clear' },
  { id: 'solid', label: 'Dark' },
  { id: 'light', label: 'Light' },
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
  // Strict owner-only guard: never render for non-admins
  if (!isOwner) return null;

  const deviceLayout = config.layouts[activeDevice];
  const validationError = validateDesignConfigForPublish(config);
  const isMobileTab = activeDevice === 'mobile';
  const maxCols = isMobileTab ? 3 : activeDevice === 'tablet' ? 5 : 6;

  const barScale = isMobileTab ? config.dock.mobileScale : config.dock.desktopScale;
  const barOffset = isMobileTab ? config.dock.mobileBottomOffset : config.dock.desktopBottomOffset;
  const barOpacity = isMobileTab ? config.dock.mobileOpacity : config.dock.desktopOpacity;
  const barStyle = isMobileTab ? config.dock.mobileStyle : config.dock.desktopStyle;
  const barMinScale = isMobileTab ? 0.75 : 0.8;

  const updateLayout = <K extends keyof DeviceLayoutConfig>(
    key: K,
    value: DeviceLayoutConfig[K]
  ) => {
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

  const updateDock = (patch: Partial<SiteDesignConfig['dock']>) => {
    onChangeConfig({
      ...config,
      dock: {
        ...config.dock,
        ...patch,
      },
    });
  };

  return (
    <aside
      role="region"
      aria-label="Admin customization panel"
      className="fixed bottom-24 right-3 left-3 sm:left-auto sm:right-5 sm:bottom-24 z-50 sm:w-[296px] max-h-[calc(100dvh-7rem)] flex flex-col rounded-[22px] border border-white/[0.09] bg-[#09090B]/95 backdrop-blur-2xl text-white shadow-[0_28px_72px_-16px_rgba(0,0,0,0.9)] overflow-hidden"
    >
      {/* Minimal header */}
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.07]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[13.5px] font-semibold tracking-[-0.015em] text-white">
            Customize
          </span>
          {dirty && (
            <span className="text-[11px] font-medium text-white/45">Unsaved</span>
          )}
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo"
            aria-label="Undo"
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo"
            aria-label="Redo"
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.08] disabled:opacity-25 transition-colors cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            title="Reset all"
            aria-label="Reset all"
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Close"
            aria-label="Close customize panel"
            className="p-1.5 rounded-full text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
        {/* Device selector */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.045]">
          {DEVICES.map((d) => {
            const Icon = d.icon;
            const active = activeDevice === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onChangeDevice(d.id)}
                className={`inline-flex items-center justify-center gap-1.5 h-8 rounded-lg text-[12px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#09090B]'
                    : 'text-white/60 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{d.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bar size, position, opacity & style */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-medium text-white/50">
              {isMobileTab ? 'iPhone bar' : 'Bottom bar'}
            </span>
            <button
              type="button"
              onClick={() =>
                isMobileTab
                  ? updateDock({
                      mobileScale: DEFAULT_DESIGN_CONFIG.dock.mobileScale,
                      mobileBottomOffset: DEFAULT_DESIGN_CONFIG.dock.mobileBottomOffset,
                      mobileOpacity: DEFAULT_DESIGN_CONFIG.dock.mobileOpacity,
                      mobileStyle: DEFAULT_DESIGN_CONFIG.dock.mobileStyle,
                    })
                  : updateDock({
                      desktopScale: DEFAULT_DESIGN_CONFIG.dock.desktopScale,
                      desktopBottomOffset: DEFAULT_DESIGN_CONFIG.dock.desktopBottomOffset,
                      desktopOpacity: DEFAULT_DESIGN_CONFIG.dock.desktopOpacity,
                      desktopStyle: DEFAULT_DESIGN_CONFIG.dock.desktopStyle,
                    })
              }
              className="text-[11px] font-medium text-white/45 hover:text-white transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Size</span>
              <span className="tabular-nums font-medium text-white">
                {Math.round(barScale * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={barMinScale}
              max={1.25}
              step={0.01}
              value={barScale}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                updateDock(isMobileTab ? { mobileScale: v } : { desktopScale: v });
              }}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Position</span>
              <span className="tabular-nums font-medium text-white">{barOffset}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={64}
              step={1}
              value={barOffset}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                updateDock(isMobileTab ? { mobileBottomOffset: v } : { desktopBottomOffset: v });
              }}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Opacity</span>
              <span className="tabular-nums font-medium text-white">{barOpacity}%</span>
            </div>
            <input
              type="range"
              min={15}
              max={100}
              step={1}
              value={barOpacity}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                updateDock(isMobileTab ? { mobileOpacity: v } : { desktopOpacity: v });
              }}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>

          <div className="space-y-1.5">
            <span className="block text-[12.5px] text-white/80">Style</span>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.045]">
              {DOCK_STYLES.map((s) => {
                const active = barStyle === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateDock(isMobileTab ? { mobileStyle: s.id } : { desktopStyle: s.id })
                    }
                    className={`h-7 rounded-lg text-[11.5px] font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-white text-[#09090B]'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Layout */}
        <div className="space-y-3 pt-3.5 border-t border-white/[0.07]">
          <span className="block text-[12px] font-medium text-white/50">Layout</span>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Columns</span>
              <span className="tabular-nums font-medium text-white">{deviceLayout.columns}</span>
            </div>
            <input
              type="range"
              min={1}
              max={maxCols}
              step={1}
              value={Math.min(deviceLayout.columns, maxCols)}
              onChange={(e) => updateLayout('columns', parseInt(e.target.value, 10))}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Side padding</span>
              <span className="tabular-nums font-medium text-white">
                {deviceLayout.paddingX}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={80}
              step={2}
              value={Math.min(deviceLayout.paddingX, 80)}
              onChange={(e) => updateLayout('paddingX', parseInt(e.target.value, 10))}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>

          <label className="block space-y-1.5">
            <div className="flex items-center justify-between text-[12.5px]">
              <span className="text-white/80">Card gap</span>
              <span className="tabular-nums font-medium text-white">{deviceLayout.cardGap}px</span>
            </div>
            <input
              type="range"
              min={8}
              max={32}
              step={1}
              value={Math.min(deviceLayout.cardGap, 32)}
              onChange={(e) => updateLayout('cardGap', parseInt(e.target.value, 10))}
              className="w-full h-1.5 accent-white cursor-pointer"
            />
          </label>
        </div>

        {(statusMessage || errorMessage || validationError) && (
          <p
            className={`text-[11.5px] font-medium ${
              errorMessage || validationError ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {errorMessage || validationError || statusMessage}
          </p>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-white/[0.07]">
        {onOpenAdminPanel && (
          <button
            type="button"
            onClick={onOpenAdminPanel}
            title="Catalog Manager"
            aria-label="Catalog Manager"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-white/75 hover:text-white transition-colors shrink-0 cursor-pointer"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          disabled={saving || publishing}
          onClick={onSaveDraft}
          className="flex-1 inline-flex items-center justify-center h-9 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-white text-[12.5px] font-medium transition-colors disabled:opacity-45 cursor-pointer"
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          disabled={saving || publishing || Boolean(validationError)}
          onClick={onPublish}
          className="flex-1 inline-flex items-center justify-center h-9 rounded-full bg-white hover:bg-white/90 text-[#09090B] text-[12.5px] font-semibold transition-all disabled:opacity-45 cursor-pointer"
        >
          {publishing ? 'Publishing...' : 'Publish'}
        </button>
      </div>
    </aside>
  );
}
