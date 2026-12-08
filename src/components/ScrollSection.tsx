import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '../hooks/useReducedMotion';

export interface ScrollSectionProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  scale?: number;
  direction?: 'up' | 'down' | 'left' | 'right';
}

/**
 * Scroll-triggered entrance section matching the homepage's kinetic reveal rhythm.
 * Animates compositor-only properties (transform + opacity) and respects reduced motion.
 */
export const ScrollSection: React.FC<ScrollSectionProps> = ({
  children,
  className = '',
  delay = 0,
  y = 26,
  scale = 0.985,
  direction = 'up',
}) => {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const initialX = direction === 'left' ? 28 : direction === 'right' ? -28 : 0;
  const initialY = direction === 'up' ? y : direction === 'down' ? -y : 0;

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, x: initialX, y: initialY, scale }}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{
        duration: 0.56,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
};

export interface KineticBarProps {
  percent: number;
  barClassName?: string;
  trackClassName?: string;
  delay?: number;
}

/**
 * Compositor-only (scaleX) progress bar that animates cleanly on scroll into view.
 */
export const KineticBar: React.FC<KineticBarProps> = ({
  percent,
  barClassName = 'bg-[#E5383B]',
  trackClassName = 'bg-white/10',
  delay = 0.08,
}) => {
  const reducedMotion = useReducedMotion();
  const clamped = Math.max(0.06, Math.min(1, percent / 100));

  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full ${trackClassName}`}>
      <motion.div
        className={`h-full w-full origin-left rounded-full ${barClassName}`}
        initial={reducedMotion ? { scaleX: clamped } : { scaleX: 0 }}
        whileInView={{ scaleX: clamped }}
        viewport={{ once: true, amount: 0.2 }}
        transition={{
          duration: reducedMotion ? 0 : 0.72,
          delay,
          ease: [0.16, 1, 0.3, 1],
        }}
      />
    </div>
  );
};

export default ScrollSection;
