import React, { Children, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useReducedMotion } from '../../hooks/useReducedMotion';

gsap.registerPlugin(ScrollTrigger);

export interface ScrollStackItemProps {
  children: React.ReactNode;
  itemClassName?: string;
}

export const ScrollStackItem: React.FC<ScrollStackItemProps> = ({
  children,
  itemClassName = '',
}) => {
  return <div className={`w-full ${itemClassName}`}>{children}</div>;
};

export interface ScrollStackProps {
  children: React.ReactNode;
  className?: string;
  itemDistance?: number;
  itemScale?: number;
  itemStackDistance?: number;
  baseTopOffset?: number;
}

export const ScrollStack: React.FC<ScrollStackProps> = ({
  children,
  className = '',
  itemDistance = 36,
  itemScale = 0.03,
  itemStackDistance = 18,
  baseTopOffset = 88,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();
  const items = Children.toArray(children);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || reducedMotion) return;

    const cardWrappers = Array.from(
      container.querySelectorAll<HTMLElement>('.scroll-stack-card-inner')
    );

    const ctx = gsap.context(() => {
      cardWrappers.forEach((card, idx) => {
        if (idx === cardWrappers.length - 1) return;
        const targetScale = Math.max(0.86, 1 - (cardWrappers.length - 1 - idx) * itemScale);

        gsap.to(card, {
          scale: targetScale,
          filter: 'brightness(0.74)',
          ease: 'none',
          scrollTrigger: {
            trigger: card,
            start: `top ${baseTopOffset + idx * itemStackDistance}px`,
            endTrigger: container,
            end: 'bottom bottom',
            scrub: true,
          },
        });
      });
    }, container);

    return () => ctx.revert();
  }, [baseTopOffset, itemScale, itemStackDistance, items.length, reducedMotion]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {items.map((child, idx) => (
        <div
          key={idx}
          style={{
            position: reducedMotion ? 'relative' : 'sticky',
            top: reducedMotion ? undefined : `${baseTopOffset + idx * itemStackDistance}px`,
            marginBottom: idx < items.length - 1 ? `${itemDistance}px` : 0,
            zIndex: idx + 1,
          }}
        >
          <div className="scroll-stack-card-inner origin-top will-change-transform">
            {child}
          </div>
        </div>
      ))}
    </div>
  );
};

export default ScrollStack;
