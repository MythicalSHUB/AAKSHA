import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface TrueFocusProps {
  sentence?: string;
  manualMode?: boolean;
  blurAmount?: number;
  borderColor?: string;
  glowColor?: string;
  animationDuration?: number;
  pauseBetweenAnimations?: number;
  className?: string;
}

export const TrueFocus: React.FC<TrueFocusProps> = ({
  sentence = 'Find your light. Frame your story.',
  manualMode = false,
  blurAmount = 1.6,
  borderColor = '#E5383B',
  glowColor = 'rgba(229, 56, 59, 0.45)',
  animationDuration = 0.42,
  pauseBetweenAnimations = 1.0,
  className = '',
}) => {
  const words = sentence.split(' ');
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [lastActiveIndex, setLastActiveIndex] = useState<number>(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [focusRect, setFocusRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (manualMode || reducedMotion) return;
    const interval = window.setInterval(
      () => {
        setCurrentIndex((prev) => (prev + 1) % words.length);
      },
      (animationDuration + pauseBetweenAnimations) * 1000
    );
    return () => window.clearInterval(interval);
  }, [animationDuration, manualMode, pauseBetweenAnimations, reducedMotion, words.length]);

  useEffect(() => {
    const updateRect = () => {
      const activeEl = wordRefs.current[currentIndex];
      const parentEl = containerRef.current;
      if (!activeEl || !parentEl) return;
      const parentRect = parentEl.getBoundingClientRect();
      const activeRect = activeEl.getBoundingClientRect();
      setFocusRect({
        x: activeRect.left - parentRect.left,
        y: activeRect.top - parentRect.top,
        width: activeRect.width,
        height: activeRect.height,
      });
    };

    updateRect();
    window.addEventListener('resize', updateRect);
    return () => window.removeEventListener('resize', updateRect);
  }, [currentIndex, words.length]);

  const handleMouseEnter = (idx: number) => {
    if (!manualMode) return;
    setLastActiveIndex(idx);
    setCurrentIndex(idx);
  };

  const handleMouseLeave = () => {
    if (!manualMode) return;
    setCurrentIndex(lastActiveIndex);
  };

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex flex-wrap items-center justify-center gap-x-[0.32em] gap-y-1 select-none ${className}`}
      aria-label={sentence}
    >
      {words.map((word, idx) => {
        const isActive = reducedMotion || idx === currentIndex;
        return (
          <span
            key={`${word}-${idx}`}
            ref={(el) => {
              wordRefs.current[idx] = el;
            }}
            onMouseEnter={() => handleMouseEnter(idx)}
            onMouseLeave={handleMouseLeave}
            className="relative inline-block px-1 py-0.5 transition-[filter,opacity] duration-300"
            style={{
              filter: isActive ? 'blur(0px)' : `blur(${blurAmount}px)`,
              opacity: isActive ? 1 : 0.72,
            }}
          >
            {word}
          </span>
        );
      })}

      {/* Camera autofocus corner-bracket box */}
      {!reducedMotion && focusRect.width > 0 && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-0"
          animate={{
            x: focusRect.x - 5,
            y: focusRect.y - 3,
            width: focusRect.width + 10,
            height: focusRect.height + 6,
            opacity: 1,
          }}
          transition={{ duration: animationDuration, ease: [0.16, 1, 0.3, 1] }}
        >
          <span
            className="absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2"
            style={{ borderColor, filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
          <span
            className="absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2"
            style={{ borderColor, filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
          <span
            className="absolute bottom-0 left-0 h-3 w-3 border-b-2 border-l-2"
            style={{ borderColor, filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
          <span
            className="absolute bottom-0 right-0 h-3 w-3 border-b-2 border-r-2"
            style={{ borderColor, filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
        </motion.div>
      )}
    </div>
  );
};

export default TrueFocus;
