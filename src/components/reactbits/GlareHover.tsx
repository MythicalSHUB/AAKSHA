import React, { useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface GlareHoverProps {
  children: React.ReactNode;
  glareColor?: string;
  glareOpacity?: number;
  glareAngle?: number;
  glareSize?: number;
  transitionDuration?: number;
  playOnce?: boolean;
  className?: string;
}

export const GlareHover: React.FC<GlareHoverProps> = ({
  children,
  glareColor = '#FFD9A0',
  glareOpacity = 0.24,
  glareAngle = -35,
  glareSize = 220,
  transitionDuration = 680,
  playOnce = false,
  className = '',
}) => {
  const [hovered, setHovered] = useState(false);
  const [played, setPlayed] = useState(false);
  const reducedMotion = useReducedMotion();

  const active = !reducedMotion && hovered && !(playOnce && played);

  return (
    <div
      onMouseEnter={() => {
        setHovered(true);
        if (playOnce) setPlayed(true);
      }}
      onMouseLeave={() => setHovered(false)}
      className={`relative overflow-hidden ${className}`}
    >
      <div
        aria-hidden="true"
        style={{
          backgroundImage: `linear-gradient(${glareAngle}deg, transparent 35%, ${glareColor} 50%, transparent 65%)`,
          backgroundSize: `${glareSize}% ${glareSize}%`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: active ? '115% 115%' : '-115% -115%',
          opacity: active ? glareOpacity : 0,
          transition: reducedMotion
            ? 'none'
            : `background-position ${transitionDuration}ms cubic-bezier(0.16, 1, 0.3, 1), opacity 220ms ease`,
        }}
        className="pointer-events-none absolute inset-0 z-20"
      />
      {children}
    </div>
  );
};

export default GlareHover;
