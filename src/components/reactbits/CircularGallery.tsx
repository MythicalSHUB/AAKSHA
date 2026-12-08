import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { GlareHover } from './GlareHover';

export interface CircularGalleryItem {
  image: string;
  text: string;
  id?: string;
  subtitle?: string;
}

export interface CircularGalleryProps {
  items: CircularGalleryItem[];
  bend?: number;
  textColor?: string;
  borderRadius?: number;
  font?: string;
  scrollSpeed?: number;
  scrollEase?: number;
  onItemClick?: (item: CircularGalleryItem, index: number) => void;
  className?: string;
}

export const CircularGallery: React.FC<CircularGalleryProps> = ({
  items,
  bend = 2.4,
  textColor = '#EEF1F4',
  borderRadius = 10,
  scrollSpeed = 1.4,
  scrollEase = 0.08,
  onItemClick,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();
  const [activeFloat, setActiveFloat] = useState<number>(0);
  const targetRef = useRef<number>(0);
  const currentRef = useRef<number>(0);
  const dragStartX = useRef<number | null>(null);
  const dragStartTarget = useRef<number>(0);
  const movedDuringDrag = useRef<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const count = items.length || 1;

  useEffect(() => {
    if (reducedMotion) {
      currentRef.current = targetRef.current;
      setActiveFloat(targetRef.current);
      return;
    }

    let rafId = 0;
    const loop = () => {
      const diff = targetRef.current - currentRef.current;
      if (Math.abs(diff) > 0.0008) {
        currentRef.current += diff * scrollEase;
        setActiveFloat(currentRef.current);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion, scrollEase]);

  const stepBy = (delta: number) => {
    targetRef.current = Math.round(targetRef.current) + delta;
    if (reducedMotion) {
      currentRef.current = targetRef.current;
      setActiveFloat(targetRef.current);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    dragStartX.current = e.clientX;
    dragStartTarget.current = targetRef.current;
    movedDuringDrag.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    if (Math.abs(dx) > 6) movedDuringDrag.current = true;
    targetRef.current = dragStartTarget.current - (dx / 240) * scrollSpeed;
    if (reducedMotion) {
      currentRef.current = targetRef.current;
      setActiveFloat(targetRef.current);
    }
  };

  const handlePointerUp = () => {
    if (dragStartX.current !== null) {
      targetRef.current = Math.round(targetRef.current);
      dragStartX.current = null;
    }
  };

  const normalizedCenter = ((Math.round(activeFloat) % count) + count) % count;

  return (
    <div className={`relative w-full select-none ${className}`}>
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative mx-auto flex h-[390px] w-full max-w-6xl cursor-grab items-center justify-center overflow-hidden touch-pan-y active:cursor-grabbing sm:h-[430px]"
      >
        {items.map((item, idx) => {
          // Shortest cyclic signed distance from current float index
          let delta = idx - (((activeFloat % count) + count) % count);
          if (delta > count / 2) delta -= count;
          if (delta < -count / 2) delta += count;

          const absDelta = Math.abs(delta);
          const visible = absDelta <= 3.2;
          const xPx = delta * 265;
          const arcY = Math.pow(delta, 2) * (bend * 12);
          const rotDeg = delta * (bend * 4.2);
          const scale = Math.max(0.76, 1 - absDelta * 0.09);
          const opacity = visible ? Math.max(0.25, 1 - absDelta * 0.28) : 0;

          return (
            <button
              key={item.id || item.text}
              type="button"
              onClick={() => {
                if (movedDuringDrag.current) return;
                if (absDelta > 0.4) {
                  targetRef.current = activeFloat + delta;
                  if (reducedMotion) {
                    currentRef.current = targetRef.current;
                    setActiveFloat(targetRef.current);
                  }
                } else {
                  onItemClick?.(item, idx);
                }
              }}
              style={{
                transform: `translate3d(${xPx}px, ${arcY}px, 0) rotate(${rotDeg}deg) scale(${scale})`,
                opacity,
                zIndex: Math.round(50 - absDelta * 10),
                pointerEvents: visible ? 'auto' : 'none',
              }}
              className="group absolute w-[250px] text-left focus-visible:outline-2 sm:w-[290px]"
            >
              <GlareHover
                glareColor="#FFD9A0"
                glareOpacity={0.22}
                glareAngle={-32}
                className="overflow-hidden border border-white/15 bg-[#171B20] shadow-[0_24px_48px_-24px_rgba(0,0,0,0.85)] transition-all duration-300 group-hover:-translate-y-1 group-hover:border-[#E5383B]"
              >
                <div style={{ borderRadius }}>
                  <div className="relative aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.text}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.05]"
                    />
                  </div>
                  <div className="flex items-center justify-between px-4 py-3">
                    <div>
                      <span
                        style={{ color: textColor }}
                        className="font-display block text-base font-bold"
                      >
                        {item.text}
                      </span>
                      {item.subtitle && (
                        <span className="block text-xs text-[#96A0AA]">{item.subtitle}</span>
                      )}
                    </div>
                    <span className="text-xs font-semibold text-[#FF6B6E]">Open</span>
                  </div>
                </div>
              </GlareHover>
            </button>
          );
        })}
      </div>

      {/* Tactile navigation & mode selector strip below the curved arc */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => stepBy(-1)}
          aria-label="Previous shooting mode"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/20 bg-[#171B20] text-[#EEF1F4] transition-colors hover:border-white"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {items.map((item, idx) => {
            const active = idx === normalizedCenter;
            return (
              <button
                key={item.id || item.text}
                type="button"
                onClick={() => {
                  let delta = idx - (((activeFloat % count) + count) % count);
                  if (delta > count / 2) delta -= count;
                  if (delta < -count / 2) delta += count;
                  targetRef.current = activeFloat + delta;
                  if (reducedMotion) {
                    currentRef.current = targetRef.current;
                    setActiveFloat(targetRef.current);
                  }
                }}
                className={`min-h-[40px] rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#E5383B] text-white'
                    : 'text-[#96A0AA] hover:bg-white/8 hover:text-[#EEF1F4]'
                }`}
              >
                {item.text}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => stepBy(1)}
          aria-label="Next shooting mode"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-white/20 bg-[#171B20] text-[#EEF1F4] transition-colors hover:border-white"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
};

export default CircularGallery;
