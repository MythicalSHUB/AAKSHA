import React from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface StarBorderProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  color?: string;
  speed?: string;
  thickness?: number;
  className?: string;
  innerClassName?: string;
  children: React.ReactNode;
}

/**
 * React Bits `StarBorder` (reactbits.dev/animations/star-border)
 * Orbiting optical highlight sweeping cleanly around button edges on dark surfaces.
 */
export const StarBorder: React.FC<StarBorderProps> = ({
  color = '#FFD9A0',
  speed = '5s',
  thickness = 1.5,
  className = '',
  innerClassName = '',
  children,
  ...rest
}) => {
  const reducedMotion = useReducedMotion();

  return (
    <button
      {...rest}
      style={{ padding: `${thickness}px` }}
      className={`group relative inline-flex overflow-hidden rounded-md transition-transform duration-200 hover:-translate-y-[1px] active:translate-y-0 ${className}`}
    >
      {!reducedMotion && (
        <>
          <span
            aria-hidden="true"
            className="star-border-orbit-bottom pointer-events-none absolute -bottom-3 -right-[200%] z-0 h-1/2 w-[300%] rounded-full opacity-75 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: `radial-gradient(circle, ${color}, transparent 18%)`,
              animationDuration: speed,
            }}
          />
          <span
            aria-hidden="true"
            className="star-border-orbit-top pointer-events-none absolute -left-[200%] -top-3 z-0 h-1/2 w-[300%] rounded-full opacity-75 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: `radial-gradient(circle, ${color}, transparent 18%)`,
              animationDuration: speed,
            }}
          />
        </>
      )}
      <span
        className={`relative z-10 inline-flex w-full items-center justify-center gap-2 rounded-[5px] ${innerClassName}`}
      >
        {children}
      </span>
    </button>
  );
};

export default StarBorder;
