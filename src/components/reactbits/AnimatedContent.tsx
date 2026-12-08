import React from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface AnimatedContentProps {
  children: React.ReactNode;
  distance?: number;
  direction?: 'vertical' | 'horizontal';
  reverse?: boolean;
  duration?: number;
  initialOpacity?: number;
  animateOpacity?: boolean;
  scale?: number;
  delay?: number;
  className?: string;
}

export const AnimatedContent: React.FC<AnimatedContentProps> = ({
  children,
  distance = 22,
  direction = 'vertical',
  reverse = false,
  duration = 0.45,
  initialOpacity = 0,
  animateOpacity = true,
  scale = 0.985,
  delay = 0,
  className = '',
}) => {
  const reducedMotion = useReducedMotion();
  const signedDist = reverse ? -distance : distance;

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={className}
      initial={{
        opacity: animateOpacity ? initialOpacity : 1,
        x: direction === 'horizontal' ? signedDist : 0,
        y: direction === 'vertical' ? signedDist : 0,
        scale,
      }}
      animate={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
      }}
      transition={{
        duration,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
};

export default AnimatedContent;
