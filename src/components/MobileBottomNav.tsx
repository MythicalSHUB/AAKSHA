import React from 'react';
import { motion } from 'motion/react';
import {
  Camera,
  Columns2,
  Home,
  PenTool,
  SlidersHorizontal,
  Target,
} from 'lucide-react';
import type { AppScreen } from '../types';

interface MobileBottomNavProps {
  currentScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
}

const MOBILE_TABS: { id: AppScreen; label: string; icon: React.ReactNode }[] = [
  { id: 'landing', label: 'Home', icon: <Home className="h-[19px] w-[19px]" aria-hidden="true" /> },
  { id: 'studio', label: 'Studio', icon: <Camera className="h-[19px] w-[19px]" aria-hidden="true" /> },
  { id: 'analysis', label: 'Analysis', icon: <PenTool className="h-[19px] w-[19px]" aria-hidden="true" /> },
  { id: 'compare', label: 'Compare', icon: <Columns2 className="h-[19px] w-[19px]" aria-hidden="true" /> },
  { id: 'practice', label: 'Practice', icon: <Target className="h-[19px] w-[19px]" aria-hidden="true" /> },
  { id: 'setup', label: 'Setup', icon: <SlidersHorizontal className="h-[19px] w-[19px]" aria-hidden="true" /> },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentScreen,
  onNavigate,
}) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[#0E1114]/92 backdrop-blur-xl md:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="mx-auto grid h-[58px] max-w-lg grid-cols-6 items-center px-1">
        {MOBILE_TABS.map((tab) => {
          const active = currentScreen === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onNavigate(tab.id)}
              aria-current={active ? 'page' : undefined}
              className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 transition-colors active:scale-95"
            >
              {active && (
                <motion.span
                  layoutId="mobile-nav-indicator"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="pointer-events-none absolute inset-x-1 inset-y-1 rounded-lg border border-[#E5383B]/45 bg-[#E5383B]/16"
                />
              )}
              <span
                className={`relative z-10 transition-colors ${
                  active ? 'text-[#FFD9A0]' : 'text-[#8E98A1]'
                }`}
              >
                {tab.icon}
              </span>
              <span
                className={`relative z-10 text-[10px] font-medium leading-none tracking-tight transition-colors ${
                  active ? 'text-[#EEF1F4]' : 'text-[#8E98A1]'
                }`}
              >
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

export default MobileBottomNav;
