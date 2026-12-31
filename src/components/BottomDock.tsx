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

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 pointer-events-none flex justify-center px-2 pb-[max(0.85rem,env(safe-area-inset-bottom))]">
      {/* Mobile-only dark liquid glass bar that smoothly morphs into a compact pill on scroll down and returns with a slight delay on scroll up or on tap */}
      <div className="md:hidden pointer-events-auto relative flex justify-center w-full max-w-full">
        <div
          className={`relative isolate overflow-hidden bg-[#050A16]/86 backdrop-blur-[28px] backdrop-saturate-[180%] border border-white/18 shadow-[0_22px_50px_-10px_rgba(0,0,0,0.64),0_6px_18px_-4px_rgba(0,0,0,0.38),inset_0_1px_0.5px_rgba(255,255,255,0.26),inset_0_-1px_0.5px_rgba(255,255,255,0.08)] transition-[width,height,border-radius,transform,box-shadow] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none will-change-[width,height] ${
            mobileCollapsed
              ? 'w-[132px] h-[42px] rounded-full duration-[420ms] active:scale-95'
              : 'w-[min(324px,calc(100vw-1.5rem))] h-[58px] rounded-[29px] duration-[500ms]'
          }`}
        >
          {/* Specular liquid glass top curve & hairline reflection */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[46%] rounded-t-[inherit] bg-gradient-to-b from-white/[0.09] via-white/[0.02] to-transparent"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-7 top-0 h-px bg-gradient-to-r from-transparent via-white/55 to-transparent"
          />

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
                    isActive
                      ? 'bg-white/[0.18] text-white ring-1 ring-white/35 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_6px_16px_-6px_rgba(0,0,0,0.45)]'
                      : 'text-white/80 hover:text-white hover:bg-white/[0.1] active:scale-95'
                  }`}
                >
                  <Icon className={`w-[17px] h-[17px] shrink-0 ${isActive ? 'text-[#7DD3FC]' : ''}`} />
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
            className={`absolute inset-0 z-10 inline-flex items-center justify-center gap-2 px-4 text-white transition-[opacity,transform] duration-[320ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/70 rounded-full ${
              mobileCollapsed
                ? 'opacity-100 scale-100 delay-100 pointer-events-auto'
                : 'opacity-0 scale-105 pointer-events-none'
            }`}
          >
            <ActiveIcon className="w-4 h-4 text-[#BAE6FD] shrink-0" />
            <span className="text-[12.5px] font-semibold tracking-[-0.01em] whitespace-nowrap">
              {activeItem.label}
            </span>
            <ChevronUp className="w-3.5 h-3.5 text-white/75 shrink-0" />
          </button>
        </div>
      </div>

      {/* Tablet & Desktop Dark Liquid Glass Floating Nav Bar */}
      <nav
        aria-label="Desktop quick bar"
        className="hidden md:flex pointer-events-auto relative isolate items-center gap-0.5 lg:gap-1 p-1.5 px-2 rounded-[30px] overflow-hidden bg-[#050A16]/86 backdrop-blur-[30px] backdrop-saturate-[180%] border border-white/18 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.64),0_6px_20px_-6px_rgba(0,0,0,0.38),inset_0_1px_0.5px_rgba(255,255,255,0.26),inset_0_-1px_0.5px_rgba(255,255,255,0.08)] max-w-full"
      >
        {/* Specular liquid glass top curve & bounce */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[48%] rounded-t-[inherit] bg-gradient-to-b from-white/[0.09] via-white/[0.02] to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-12 bottom-0 h-px bg-gradient-to-r from-transparent via-[#93C5FD]/40 to-transparent"
        />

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
                isActive
                  ? 'bg-white/[0.18] text-white ring-1 ring-white/38 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_6px_16px_-6px_rgba(0,0,0,0.45)]'
                  : 'text-white/82 hover:text-white hover:bg-white/[0.1] active:scale-95'
              }`}
            >
              <Icon className={`w-[16px] h-[16px] ${isActive ? 'text-[#7DD3FC]' : ''}`} />
              <span className="text-[10.5px] font-semibold leading-none tracking-[-0.01em]">
                {item.label}
              </span>
            </button>
          );
        })}

        <span
          aria-hidden="true"
          className="relative z-10 w-px h-6 bg-white/20 mx-0.5 shrink-0"
        />

        {/* Crisp white "+ Submit" button */}
        <button
          type="button"
          onClick={onOpenSubmit}
          className="relative z-10 inline-flex items-center justify-center gap-1.5 px-4 h-[44px] rounded-[22px] bg-white hover:bg-[#F1F5F9] active:scale-95 text-[#090D16] text-[12.5px] font-bold tracking-[-0.01em] shadow-[0_8px_22px_-8px_rgba(0,0,0,0.4)] transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]/80"
        >
          <Plus className="w-3.5 h-3.5 text-[#090D16] shrink-0" strokeWidth={2.6} />
          <span>Submit</span>
        </button>
      </nav>
    </div>
  );
}
