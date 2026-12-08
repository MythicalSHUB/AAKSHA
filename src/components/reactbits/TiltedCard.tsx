import React, { useRef } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface TiltedCardProps {
  children: React.ReactNode;
  captionText?: string;
  rotateAmplitude?: number;
  scaleOnHover?: number;
  className?: string;
}

const SPRING_CONFIG = {
  damping: 26,
  stiffness: 180,
  mass: 1.1,
};

export const TiltedCard: React.FC<TiltedCardProps> = ({
  children,
  captionText,
  rotateAmplitude = 8,
  scaleOnHover = 1.02,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  const rotateX = useSpring(useMotionValue(0), SPRING_CONFIG);
  const rotateY = useSpring(useMotionValue(0), SPRING_CONFIG);
  const scale = useSpring(1, SPRING_CONFIG);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const offsetX = e.clientX - rect.left - rect.width / 2;
    const offsetY = e.clientY - rect.top - rect.height / 2;

    rotateX.set((offsetY / (rect.height / 2)) * -rotateAmplitude);
    rotateY.set((offsetX / (rect.width / 2)) * rotateAmplitude);
  };

  const handleMouseEnter = () => {
    if (reducedMotion) return;
    scale.set(scaleOnHover);
  };

  const handleMouseLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
    scale.set(1);
  };

  return (
    <figure
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative [perspective:900px] ${className}`}
    >
      <motion.div
        style={{
          rotateX: reducedMotion ? 0 : rotateX,
          rotateY: reducedMotion ? 0 : rotateY,
          scale: reducedMotion ? 1 : scale,
          transformStyle: 'preserve-3d',
        }}
        className="h-full w-full will-change-transform"
      >
        {children}
      </motion.div>
      {captionText && <figcaption className="sr-only">{captionText}</figcaption>}
    </figure>
  );
};

export default TiltedCard;
