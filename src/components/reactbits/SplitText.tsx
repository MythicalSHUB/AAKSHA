import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SplitTextProps {
  text: string;
  className?: string;
  delay?: number;
  duration?: number;
  ease?: string;
  splitType?: 'chars' | 'words';
  from?: gsap.TweenVars;
  to?: gsap.TweenVars;
  tag?: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  onLetterAnimationComplete?: () => void;
}

export const SplitText: React.FC<SplitTextProps> = ({
  text,
  className = '',
  delay = 32,
  duration = 0.55,
  ease = 'power3.out',
  splitType = 'words',
  from = { opacity: 0, y: 22 },
  to = { opacity: 1, y: 0 },
  tag: Tag = 'h1',
  onLetterAnimationComplete,
}) => {
  const containerRef = useRef<HTMLElement | null>(null);
  const hasPlayedRef = useRef(false);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (hasPlayedRef.current || !containerRef.current) return;
    hasPlayedRef.current = true;

    const nodes = containerRef.current.querySelectorAll('.split-unit');
    if (reducedMotion || nodes.length === 0) {
      gsap.set(nodes, { opacity: 1, y: 0 });
      onLetterAnimationComplete?.();
      return;
    }

    const tween = gsap.fromTo(nodes, from, {
      ...to,
      duration,
      ease,
      stagger: delay / 1000,
      clearProps: 'transform',
      onComplete: () => onLetterAnimationComplete?.(),
    });

    return () => {
      tween.kill();
    };
  }, [delay, duration, ease, from, onLetterAnimationComplete, reducedMotion, to]);

  const words = text.split(' ');

  return (
    <Tag
      ref={containerRef as React.Ref<never>}
      className={className}
      aria-label={text}
      style={{ textWrap: 'balance' } as React.CSSProperties}
    >
      {words.map((word, wIdx) => (
        <span key={`${word}-${wIdx}`} className="inline-block whitespace-nowrap mr-[0.26em] last:mr-0">
          {splitType === 'chars' ? (
            word.split('').map((char, cIdx) => (
              <span
                key={`${char}-${cIdx}`}
                aria-hidden="true"
                className="split-unit inline-block will-change-transform"
              >
                {char}
              </span>
            ))
          ) : (
            <span aria-hidden="true" className="split-unit inline-block will-change-transform">
              {word}
            </span>
          )}
        </span>
      ))}
    </Tag>
  );
};

export default SplitText;
