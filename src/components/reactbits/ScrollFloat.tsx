import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '../../hooks/useReducedMotion';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollFloatProps {
  children: React.ReactNode;
  scrollContainerRef?: React.RefObject<HTMLElement | null>;
  containerClassName?: string;
  textClassName?: string;
  animationDuration?: number;
  ease?: string;
  scrollStart?: string;
  scrollEnd?: string;
  stagger?: number;
  as?: 'h1' | 'h2' | 'h3';
}

export const ScrollFloat: React.FC<ScrollFloatProps> = ({
  children,
  scrollContainerRef,
  containerClassName = '',
  textClassName = '',
  animationDuration = 0.85,
  ease = 'back.inOut(1.6)',
  scrollStart = 'top bottom-=12%',
  scrollEnd = 'bottom center+=10%',
  stagger = 0.025,
  as: Tag = 'h2',
}) => {
  const containerRef = useRef<HTMLHeadingElement | null>(null);
  const reducedMotion = useReducedMotion();

  const words = useMemo(() => {
    const text = typeof children === 'string' ? children : '';
    return text.split(' ');
  }, [children]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || reducedMotion || typeof children !== 'string') return;

    const scroller = scrollContainerRef?.current ?? undefined;
    const chars = el.querySelectorAll('.scroll-float-char');
    if (chars.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        chars,
        {
          willChange: 'opacity, transform',
          opacity: 0,
          yPercent: 95,
          scaleY: 1.6,
          scaleX: 0.82,
          transformOrigin: '50% 0%',
        },
        {
          duration: animationDuration,
          ease,
          opacity: 1,
          yPercent: 0,
          scaleY: 1,
          scaleX: 1,
          stagger,
          scrollTrigger: {
            trigger: el,
            scroller,
            start: scrollStart,
            end: scrollEnd,
            scrub: true,
          },
        }
      );
    }, el);

    return () => ctx.revert();
  }, [animationDuration, children, ease, reducedMotion, scrollContainerRef, scrollEnd, scrollStart, stagger]);

  return (
    <Tag
      ref={containerRef}
      className={`overflow-hidden ${containerClassName}`}
      style={{ textWrap: 'balance' } as React.CSSProperties}
    >
      <span className={`inline-block ${textClassName}`}>
        {typeof children === 'string'
          ? words.map((word, wIdx) => (
              <span key={`${word}-${wIdx}`} className="inline-block whitespace-nowrap mr-[0.26em] last:mr-0">
                {word.split('').map((char, cIdx) => (
                  <span key={`${char}-${cIdx}`} className="scroll-float-char inline-block">
                    {char}
                  </span>
                ))}
              </span>
            ))
          : children}
      </span>
    </Tag>
  );
};

export default ScrollFloat;
