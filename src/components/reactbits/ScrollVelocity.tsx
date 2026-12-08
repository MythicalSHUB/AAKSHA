import React, { useLayoutEffect, useRef, useState } from 'react';
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface ScrollVelocityProps {
  texts: string[];
  velocity?: number;
  className?: string;
  damping?: number;
  stiffness?: number;
  numCopies?: number;
  parallaxClassName?: string;
  scrollerClassName?: string;
}

function wrap(min: number, max: number, v: number): number {
  const range = max - min;
  if (range === 0) return min;
  return ((((v - min) % range) + range) % range) + min;
}

interface VelocityRowProps {
  text: string;
  baseVelocity: number;
  className: string;
  damping: number;
  stiffness: number;
  numCopies: number;
  parallaxClassName: string;
  scrollerClassName: string;
  reducedMotion: boolean;
}

const VelocityRow: React.FC<VelocityRowProps> = ({
  text,
  baseVelocity,
  className,
  damping,
  stiffness,
  numCopies,
  parallaxClassName,
  scrollerClassName,
  reducedMotion,
}) => {
  const baseX = useMotionValue(0);
  const { scrollY } = useScroll();
  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, { damping, stiffness });
  const velocityFactor = useTransform(smoothVelocity, [0, 1200], [0, 4.5], { clamp: false });

  const copyRef = useRef<HTMLSpanElement | null>(null);
  const [copyWidth, setCopyWidth] = useState<number>(0);

  useLayoutEffect(() => {
    const measure = () => {
      if (copyRef.current) {
        setCopyWidth(copyRef.current.offsetWidth);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [text]);

  const directionFactor = useRef<number>(1);

  useAnimationFrame((_t, delta) => {
    if (reducedMotion || copyWidth === 0) return;
    let moveBy = directionFactor.current * baseVelocity * (delta / 1000);
    const vf = velocityFactor.get();
    if (vf < 0) directionFactor.current = -1;
    else if (vf > 0) directionFactor.current = 1;

    moveBy += directionFactor.current * moveBy * Math.min(3.5, Math.abs(vf));
    baseX.set(baseX.get() + moveBy);
  });

  const x = useTransform(baseX, (v) => {
    if (copyWidth === 0) return '0px';
    return `${wrap(-copyWidth, 0, v)}px`;
  });

  return (
    <div className={`relative overflow-hidden whitespace-nowrap ${parallaxClassName}`}>
      <motion.div
        style={{ x: reducedMotion ? 0 : x }}
        className={`flex w-max will-change-transform ${scrollerClassName}`}
      >
        {Array.from({ length: numCopies }).map((_, idx) => (
          <span
            key={idx}
            ref={idx === 0 ? copyRef : undefined}
            className={`inline-block shrink-0 pr-10 ${className}`}
          >
            {text}
          </span>
        ))}
      </motion.div>
    </div>
  );
};

export const ScrollVelocity: React.FC<ScrollVelocityProps> = ({
  texts,
  velocity = 58,
  className = '',
  damping = 50,
  stiffness = 380,
  numCopies = 4,
  parallaxClassName = '',
  scrollerClassName = '',
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <div className="space-y-2 overflow-hidden py-4">
      {texts.map((text, idx) => (
        <VelocityRow
          key={idx}
          text={text}
          baseVelocity={idx % 2 === 0 ? velocity : -velocity}
          className={className}
          damping={damping}
          stiffness={stiffness}
          numCopies={numCopies}
          parallaxClassName={parallaxClassName}
          scrollerClassName={scrollerClassName}
          reducedMotion={reducedMotion}
        />
      ))}
    </div>
  );
};

export default ScrollVelocity;
