import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '../../hooks/useReducedMotion';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollRevealProps {
  children: React.ReactNode;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  enableBlur?: boolean;
  baseOpacity?: number;
  baseRotation?: number;
  blurStrength?: number;
  containerClassName?: string;
  textClassName?: string;
  rotationEnd?: string;
  wordAnimationEnd?: string;
}

export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  scrollContainerRef,
  enableBlur = true,
  baseOpacity = 0.14,
  baseRotation = 2,
  blurStrength = 4,
  containerClassName = '',
  textClassName = '',
  rotationEnd = 'bottom center',
  wordAnimationEnd = 'bottom center+=8%',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  const tokens = useMemo(() => {
    const text = typeof children === 'string' ? children : '';
    return text.split(/(\s+)/);
  }, [children]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || reducedMotion) return;

    const scroller = scrollContainerRef?.current ?? undefined;
    const wordNodes = el.querySelectorAll('.scroll-reveal-word');
    if (wordNodes.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { transformOrigin: '0% 50%', rotate: baseRotation },
        {
          ease: 'none',
          rotate: 0,
          scrollTrigger: {
            trigger: el,
            scroller,
            start: 'top bottom-=10%',
            end: rotationEnd,
            scrub: true,
          },
        }
      );

      gsap.fromTo(
        wordNodes,
        {
          opacity: baseOpacity,
          filter: enableBlur ? `blur(${blurStrength}px)` : 'none',
          willChange: 'opacity, filter',
        },
        {
          ease: 'none',
          opacity: 1,
          filter: 'blur(0px)',
          stagger: 0.05,
          scrollTrigger: {
            trigger: el,
            scroller,
            start: 'top bottom-=16%',
            end: wordAnimationEnd,
            scrub: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [
    baseOpacity,
    baseRotation,
    blurStrength,
    enableBlur,
    reducedMotion,
    rotationEnd,
    scrollContainerRef,
    wordAnimationEnd,
  ]);

  return (
    <div ref={containerRef} className={containerClassName}>
      <p className={textClassName}>
        {typeof children === 'string'
          ? tokens.map((token, idx) =>
              /^\s+$/.test(token) ? (
                <React.Fragment key={idx}>{token}</React.Fragment>
              ) : (
                <span key={idx} className="scroll-reveal-word inline-block">
                  {token}
                </span>
              )
            )
          : children}
      </p>
    </div>
  );
};

export default ScrollReveal;
