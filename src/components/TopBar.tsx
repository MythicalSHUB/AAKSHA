import React from 'react';
import { ShieldCheck } from 'lucide-react';
import type { AppScreen } from '../types';

interface TopBarProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onOpenPrivacy: () => void;
  darkSurface?: boolean;
  hasAnalysis: boolean;
  canCompare: boolean;
}

const NAV_ITEMS: { id: AppScreen; label: string }[] = [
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
}) => {
  return (
    <header
      className={`sticky top-0 z-30 border-b transition-colors ${
        darkSurface
          ? 'border-[#8E98A1]/25 bg-[#1C2126] text-[#F5F8FA]'
          : 'border-[#8E98A1]/35 bg-[#E9EEF2] text-[#23272B]'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="font-display min-h-[44px] shrink-0 whitespace-nowrap text-lg font-bold tracking-tight"
        >
          AAKSHA
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Primary navigation"
          className="no-scrollbar flex items-center gap-4 overflow-x-auto sm:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const active = currentScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`relative min-h-[44px] shrink-0 whitespace-nowrap text-sm transition-colors ${
                  active
                    ? darkSurface
                      ? 'font-semibold text-white'
                      : 'font-semibold text-[#23272B]'
                    : darkSurface
                      ? 'text-[#A7B1BA] hover:text-white'
                      : 'text-[#505A63] hover:text-[#23272B]'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-2 h-[2px] bg-[#D7262E]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single utility/primary action (Privacy reachable from every screen) */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenPrivacy}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-sm font-medium transition-colors ${
              darkSurface
                ? 'border-[#8E98A1]/40 text-[#E9EEF2] hover:border-[#E9EEF2]'
                : 'border-[#8E98A1]/60 text-[#23272B] hover:border-[#23272B]'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Privacy</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default TopBar;
