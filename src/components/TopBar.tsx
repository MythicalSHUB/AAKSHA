import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { AppScreen } from '../types';
import { GooeyNav } from './reactbits/GooeyNav';

interface TopBarProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onOpenPrivacy: () => void;
  darkSurface?: boolean;
  isLanding?: boolean;
  hasAnalysis: boolean;
  canCompare: boolean;
}

const NAV_ITEMS: { id: AppScreen; label: string }[] = [
  { id: 'landing', label: 'Home' },
  { id: 'studio', label: 'Studio' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'compare', label: 'Compare' },
  { id: 'practice', label: 'Practice' },
  { id: 'setup', label: 'Setup' },
];

export const TopBar: React.FC<TopBarProps> = ({
  currentScreen,
  onNavigate,
  onOpenPrivacy,
  darkSurface = false,
  isLanding = false,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isLanding) {
      setScrolled(false);
      return;
    }
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isLanding]);

  const useDarkTextScheme = darkSurface || isLanding;
  const activeNavIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) => item.id === currentScreen)
  );
  const currentLabel = NAV_ITEMS[activeNavIndex]?.label ?? '';

  const headerClass = isLanding
    ? scrolled
      ? 'fixed inset-x-0 top-0 z-40 border-b border-white/10 bg-[#0E1114]/92 text-[#EEF1F4] backdrop-blur-md transition-all duration-300'
      : 'fixed inset-x-0 top-0 z-40 border-b border-transparent bg-[#07090C]/70 text-[#EEF1F4] backdrop-blur-sm transition-all duration-300 md:bg-transparent md:backdrop-blur-none'
    : darkSurface
      ? 'sticky top-0 z-40 border-b border-white/10 bg-[#0E1114]/92 text-[#EEF1F4] backdrop-blur-md transition-colors'
      : 'sticky top-0 z-40 border-b border-[#CFD7DF] bg-[#E9EEF2]/95 text-[#23272B] backdrop-blur-md transition-colors';

  return (
    <header className={headerClass}>
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6 md:h-16">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display min-h-[44px] shrink-0 whitespace-nowrap text-[18px] font-bold tracking-[-0.03em] md:text-[19px]"
        >
          AAKSHA
        </button>

        {/* Zone 2 (Mobile): Clean centered screen title (navigation moves to ergonomic bottom bar) */}
        {!isLanding && (
          <span className="font-display truncate text-sm font-semibold tracking-tight text-[#C6CED6] md:hidden">
            {currentLabel}
          </span>
        )}

        {/* Zone 2 (Desktop): React Bits GooeyNav with WebGL2 liquid metaball pill (unmounted on mobile) */}
        {isDesktop && (
          <div className="hidden min-w-0 items-center justify-center md:flex">
            <GooeyNav
              ariaLabel="Primary navigation"
              items={NAV_ITEMS.map((item) => ({ label: item.label }))}
              activeIndex={activeNavIndex}
              onChange={(index) => {
                const target = NAV_ITEMS[index];
                if (target) onNavigate(target.id);
              }}
              theme={useDarkTextScheme ? 'dark' : 'light'}
              color={useDarkTextScheme ? '#C92428' : '#23272B'}
              activeTextColor="#FFFFFF"
              colors={useDarkTextScheme ? ['#C92428', '#FFD9A0'] : ['#C92428', '#23272B']}
              size="sm"
              frame={true}
              particleCount={14}
              spread={48}
              animationTime={540}
              gooeyness={0.52}
              wobble={0.5}
              hoverEffect={true}
            />
          </div>
        )}

        {/* Zone 3: Single Privacy action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenPrivacy}
            aria-label="Open privacy and session controls"
            className={`inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors sm:px-3 ${
              useDarkTextScheme
                ? 'border border-white/15 bg-white/8 text-[#EEF1F4] hover:bg-white/16'
                : 'border border-[#CFD7DF] bg-white text-[#23272B] hover:border-[#23272B]'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Privacy</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
