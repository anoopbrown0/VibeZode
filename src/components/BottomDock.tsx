import { useEffect, useRef, useState } from 'react';
import {
  ChevronUp,
  Gamepad2,
  LayoutGrid,
  Plus,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { ProjectCategory } from '../data/projects';
import type { DockStyleMode } from '../lib/designConfig';

export type DockFilterMode =
  | 'All'
  | ProjectCategory
  | 'Interactive'
  | 'Community'
  | 'Saved';

interface BottomDockProps {
  activeView: 'discover' | 'showcase' | 'leaderboard' | 'saved';
  activeFilter: DockFilterMode;
  savedCount?: number;
  mobileScale?: number;
  mobileBottomOffset?: number;
  mobileOpacity?: number;
  mobileStyle?: DockStyleMode;
  desktopScale?: number;
  desktopBottomOffset?: number;
  desktopOpacity?: number;
  desktopStyle?: DockStyleMode;
  onSelectFilter: (filter: DockFilterMode) => void;
  onOpenShowcase: () => void;
  onOpenLeaderboard: () => void;
  onOpenSubmit: () => void;
}

interface DockItem {
  id: 'Game' | 'App' | 'Showcase' | 'Leaderboard';
  label: string;
  icon: typeof Gamepad2;
}

const NAV_ITEMS: DockItem[] = [
  { id: 'Showcase', label: 'Showcase', icon: Sparkles },
  { id: 'App', label: 'Apps', icon: LayoutGrid },
  { id: 'Game', label: 'Games', icon: Gamepad2 },
  { id: 'Leaderboard', label: 'Ranking', icon: Trophy },
];

const EXPAND_DELAY_MS = 320;
const EXPAND_UP_THRESHOLD = 16;

export function BottomDock({
  activeView,
  activeFilter,
  mobileScale = 1,
  mobileBottomOffset = 14,
  mobileOpacity = 86,
  mobileStyle = 'liquid',
  desktopScale = 1,
  desktopBottomOffset = 14,
  desktopOpacity = 86,
  desktopStyle = 'liquid',
  onSelectFilter,
  onOpenShowcase,
  onOpenLeaderboard,
  onOpenSubmit,
}: BottomDockProps) {
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const lastScrollYRef = useRef(0);
  const collapsedRef = useRef(false);
  const expandTimerRef = useRef<number | null>(null);
  const upDistanceRef = useRef(0);

  const clearExpandTimer = () => {
    if (expandTimerRef.current !== null) {
      window.clearTimeout(expandTimerRef.current);
      expandTimerRef.current = null;
    }
  };

  const setCollapsed = (next: boolean) => {
    clearExpandTimer();
    upDistanceRef.current = 0;
    collapsedRef.current = next;
    setMobileCollapsed(next);
  };

  useEffect(() => {
    lastScrollYRef.current = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);

    const scheduleExpand = () => {
      if (expandTimerRef.current !== null) return;
      expandTimerRef.current = window.setTimeout(() => {
        expandTimerRef.current = null;
        upDistanceRef.current = 0;
        collapsedRef.current = false;
        setMobileCollapsed(false);
      }, EXPAND_DELAY_MS);
    };

    const handleScroll = () => {
      const currentY = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const delta = currentY - lastScrollYRef.current;

      // Shrink when scrolling down; when scrolling up or reaching the top, return after a slight delay rather than instantly.
      if (!collapsedRef.current) {
        if (delta > 28 && currentY > 140) {
          setCollapsed(true);
          lastScrollYRef.current = currentY;
        } else if (delta < 0) {
          lastScrollYRef.current = currentY;
        }
      } else {
        if (delta > 4) {
          clearExpandTimer();
          upDistanceRef.current = 0;
        } else if (currentY <= 12) {
          scheduleExpand();
        } else if (delta < 0 && currentY < maxScroll - 4) {
          upDistanceRef.current += -delta;
          if (upDistanceRef.current >= EXPAND_UP_THRESHOLD) {
            scheduleExpand();
          }
        }
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearExpandTimer();
    };
  }, []);

  const activeItem =
    NAV_ITEMS.find((item) =>
      item.id === 'Showcase'
        ? activeView === 'showcase'
        : item.id === 'Leaderboard'
          ? activeView === 'leaderboard'
          : activeView === 'discover' && activeFilter === item.id
    ) ?? NAV_ITEMS[2];

  const ActiveIcon = activeItem.icon;

  const safeMobileScale = Math.max(0.75, Math.min(1.25, mobileScale));
  const safeMobileBottom = Math.max(0, Math.min(64, mobileBottomOffset));
  const safeMobileOpacity = Math.max(15, Math.min(100, mobileOpacity));
  const safeDesktopScale = Math.max(0.8, Math.min(1.25, desktopScale));
  const safeDesktopBottom = Math.max(0, Math.min(64, desktopBottomOffset));
  const safeDesktopOpacity = Math.max(15, Math.min(100, desktopOpacity));

  const getDockAppearance = (style: DockStyleMode, opacityPct: number) => {
    const a = Number((opacityPct / 100).toFixed(2));
    switch (style) {
      case 'clear':
        return {
          backgroundColor: `rgba(15, 23, 42, ${(a * 0.48).toFixed(2)})`,
          surfaceClass:
            'backdrop-blur-[20px] backdrop-saturate-[160%] border border-white/28 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.45),inset_0_1px_0.5px_rgba(255,255,255,0.34)]',
          isLight: false,
          showSpecular: true,
          showBottomGlow: false,
        };
      case 'solid':
        return {
          backgroundColor: `rgba(9, 11, 18, ${a})`,
          surfaceClass:
            'backdrop-blur-[12px] border border-white/12 shadow-[0_20px_48px_-10px_rgba(0,0,0,0.72),0_4px_14px_-4px_rgba(0,0,0,0.45)]',
          isLight: false,
          showSpecular: false,
          showBottomGlow: false,
        };
      case 'light':
        return {
          backgroundColor: `rgba(255, 255, 255, ${a})`,
          surfaceClass:
            'backdrop-blur-[26px] backdrop-saturate-[180%] border border-black/10 shadow-[0_22px_50px_-12px_rgba(2,6,23,0.34),0_6px_18px_-4px_rgba(2,6,23,0.16),inset_0_1px_0.5px_rgba(255,255,255,0.85)]',
          isLight: true,
          showSpecular: true,
          showBottomGlow: false,
        };
      case 'liquid':
      default:
        return {
          backgroundColor: `rgba(5, 10, 22, ${a})`,
          surfaceClass:
            'backdrop-blur-[28px] backdrop-saturate-[180%] border border-white/18 shadow-[0_22px_50px_-10px_rgba(0,0,0,0.64),0_6px_18px_-4px_rgba(0,0,0,0.38),inset_0_1px_0.5px_rgba(255,255,255,0.26),inset_0_-1px_0.5px_rgba(255,255,255,0.08)]',
          isLight: false,
          showSpecular: true,
          showBottomGlow: true,
        };
    }
  };

  const mobileLook = getDockAppearance(mobileStyle, safeMobileOpacity);
  const desktopLook = getDockAppearance(desktopStyle, safeDesktopOpacity);

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none flex justify-center px-2">
      {/* Mobile-only dark liquid glass bar that smoothly morphs into a compact pill on scroll down and returns with a slight delay on scroll up or on tap */}
      <div
        style={{
          paddingBottom: `max(${safeMobileBottom}px, env(safe-area-inset-bottom))`,
        }}
        className="md:hidden pointer-events-auto relative flex justify-center w-full max-w-full transition-[padding] duration-150"
      >
        <div
          style={{
            transform: `scale(${safeMobileScale})`,
            transformOrigin: 'bottom center',
            backgroundColor: mobileLook.backgroundColor,
          }}
          className={`relative isolate overflow-hidden ${mobileLook.surfaceClass} transition-[width,height,border-radius,transform,box-shadow,background-color] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[width,height] ${
            mobileCollapsed
              ? 'w-[132px] h-[42px] rounded-full duration-[420ms] active:scale-95'
              : 'w-[min(324px,calc(100vw-1.5rem))] h-[58px] rounded-[29px] duration-[500ms]'
          }`}
        >
          {/* Specular liquid glass top curve & hairline reflection */}
          {mobileLook.showSpecular && (
            <>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-[46%] rounded-t-[inherit] bg-gradient-to-b ${
                  mobileLook.isLight
                    ? 'from-white/60 via-white/15 to-transparent'
                    : 'from-white/[0.09] via-white/[0.02] to-transparent'
                }`}
              />
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-r from-transparent ${
                  mobileLook.isLight ? 'via-white/95' : 'via-white/55'
                } to-transparent`}
              />
            </>
          )}

          {/* Expanded 4-tab mobile navigation */}
          <nav
            aria-label="Mobile quick bar"
            aria-hidden={mobileCollapsed}
            className={`absolute inset-0 flex items-center justify-between gap-0 px-1 py-1 transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
              mobileCollapsed
                ? 'opacity-0 scale-90 pointer-events-none'
                : 'opacity-100 scale-100 delay-75'
            }`}
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'Showcase'
                  ? activeView === 'showcase'
                  : item.id === 'Leaderboard'
                    ? activeView === 'leaderboard'
                    : activeView === 'discover' && activeFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  tabIndex={mobileCollapsed ? -1 : 0}
                  onClick={() => {
                    if (item.id === 'Showcase') onOpenShowcase();
                    else if (item.id === 'Leaderboard') onOpenLeaderboard();
                    else onSelectFilter(item.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative z-10 flex flex-col items-center justify-center gap-0.5 flex-1 min-w-0 h-[50px] px-0.5 rounded-[24px] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${
                    mobileLook.isLight
                      ? isActive
                        ? 'bg-[#090D16]/[0.1] text-[#090D16] ring-1 ring-[#090D16]/12 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]'
                        : 'text-[#090D16]/70 hover:text-[#090D16] hover:bg-[#090D16]/[0.06] active:scale-95'
                      : isActive
                        ? 'bg-white/[0.18] text-white ring-1 ring-white/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_6px_16px_-6px_rgba(0,0,0,0.45)]'
                        : 'text-white/80 hover:text-white hover:bg-white/[0.1] active:scale-95'
                  }`}
                >
                  <Icon
                    className={`w-[17px] h-[17px] shrink-0 ${
                      isActive
                        ? mobileLook.isLight
                          ? 'text-[#0284C7]'
                          : 'text-[#7DD3FC]'
                        : ''
                    }`}
                  />
                  <span className="text-[10px] font-semibold leading-[1.15] tracking-[-0.01em] whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Collapsed tap-to-expand pill trigger */}
          <button
            type="button"
            tabIndex={mobileCollapsed ? 0 : -1}
            aria-hidden={!mobileCollapsed}
            onClick={() => setCollapsed(false)}
            aria-label={`Expand navigation bar (${activeItem.label} active)`}
            className={`absolute inset-0 z-10 inline-flex items-center justify-center gap-2 px-4 ${
              mobileLook.isLight ? 'text-[#090D16]' : 'text-white'
            } transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 rounded-full ${
              mobileCollapsed
                ? 'opacity-100 scale-100 delay-100 pointer-events-auto'
                : 'opacity-0 scale-105 pointer-events-none'
            }`}
          >
            <ActiveIcon
              className={`w-4 h-4 shrink-0 ${
                mobileLook.isLight ? 'text-[#0284C7]' : 'text-[#BAE6FD]'
              }`}
            />
            <span className="text-[12.5px] font-semibold tracking-[-0.01em] whitespace-nowrap">
              {activeItem.label}
            </span>
            <ChevronUp
              className={`w-3.5 h-3.5 shrink-0 ${
                mobileLook.isLight ? 'text-[#090D16]/65' : 'text-white/75'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Tablet & Desktop Dark Liquid Glass Floating Nav Bar */}
      <div
        style={{
          paddingBottom: `max(${safeDesktopBottom}px, env(safe-area-inset-bottom))`,
        }}
        className="hidden md:flex pointer-events-none justify-center transition-[padding] duration-150"
      >
      <nav
        aria-label="Desktop quick bar"
        style={{
          transform: `scale(${safeDesktopScale})`,
          transformOrigin: 'bottom center',
          backgroundColor: desktopLook.backgroundColor,
        }}
        className={`pointer-events-auto relative isolate flex items-center gap-0.5 lg:gap-1 p-1.5 px-2 rounded-[30px] overflow-hidden ${desktopLook.surfaceClass} max-w-full transition-[transform,background-color,box-shadow] duration-150`}
      >
        {/* Specular liquid glass top curve & bounce */}
        {desktopLook.showSpecular && (
          <>
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-0 top-0 h-[48%] rounded-t-[inherit] bg-gradient-to-b ${
                desktopLook.isLight
                  ? 'from-white/65 via-white/20 to-transparent'
                  : 'from-white/[0.09] via-white/[0.02] to-transparent'
              }`}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent ${
                desktopLook.isLight ? 'via-white/95' : 'via-white/60'
              } to-transparent`}
            />
          </>
        )}
        {desktopLook.showBottomGlow && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-12 bottom-0 h-px bg-gradient-to-r from-transparent via-[#93C5FD]/40 to-transparent"
          />
        )}

        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.id === 'Showcase'
              ? activeView === 'showcase'
              : item.id === 'Leaderboard'
                ? activeView === 'leaderboard'
                : activeView === 'discover' && activeFilter === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'Showcase') onOpenShowcase();
                else if (item.id === 'Leaderboard') onOpenLeaderboard();
                else onSelectFilter(item.id);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative z-10 flex flex-col items-center justify-center gap-0.5 w-[72px] lg:w-[78px] h-[44px] rounded-[22px] transition-all duration-200 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 ${
                desktopLook.isLight
                  ? isActive
                    ? 'bg-[#090D16]/[0.1] text-[#090D16] ring-1 ring-[#090D16]/12 shadow-[inset_0_1px_1px_rgba(255,255,255,0.6)]'
                    : 'text-[#090D16]/70 hover:text-[#090D16] hover:bg-[#090D16]/[0.06] active:scale-95'
                  : isActive
                    ? 'bg-white/[0.18] text-white ring-1 ring-white/38 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_6px_16px_-6px_rgba(0,0,0,0.45)]'
                    : 'text-white/82 hover:text-white hover:bg-white/[0.1] active:scale-95'
              }`}
            >
              <Icon
                className={`w-[16px] h-[16px] ${
                  isActive
                    ? desktopLook.isLight
                      ? 'text-[#0284C7]'
                      : 'text-[#7DD3FC]'
                    : ''
                }`}
              />
              <span className="text-[10.5px] font-semibold leading-none tracking-[-0.01em]">
                {item.label}
              </span>
            </button>
          );
        })}

        <span
          aria-hidden="true"
          className={`relative z-10 w-px h-6 mx-0.5 shrink-0 ${
            desktopLook.isLight ? 'bg-[#090D16]/15' : 'bg-white/20'
          }`}
        />

        {/* Submit CTA adapted for dark or light frosted bar style */}
        <button
          type="button"
          onClick={onOpenSubmit}
          className={`relative z-10 inline-flex items-center justify-center gap-1.5 px-4 h-[44px] rounded-[22px] active:scale-95 text-[12.5px] font-bold tracking-[-0.01em] transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
            desktopLook.isLight
              ? 'bg-[#090D16] hover:bg-[#1E293B] text-white border border-[#090D16] shadow-[0_8px_22px_-6px_rgba(2,6,23,0.35)] focus-visible:ring-[#090D16]/40'
              : 'bg-white hover:bg-[#F1F5F9] text-[#090D16] border border-white/90 shadow-[0_8px_22px_-6px_rgba(0,0,0,0.48)] focus-visible:ring-white/80'
          }`}
        >
          <Plus
            className={`w-3.5 h-3.5 shrink-0 ${
              desktopLook.isLight ? 'text-white' : 'text-[#090D16]'
            }`}
            strokeWidth={2.75}
          />
          <span>Submit</span>
        </button>
      </nav>
      </div>
    </div>
  );
}
