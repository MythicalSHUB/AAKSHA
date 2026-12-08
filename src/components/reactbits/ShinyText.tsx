import React from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface ShinyTextProps {
  text: string;
  disabled?: boolean;
  speed?: number;
  className?: string;
  dark?: boolean;
}

export const ShinyText: React.FC<ShinyTextProps> = ({
  text,
  disabled = false,
  speed = 2.4,
  className = '',
  dark = false,
}) => {
  const reducedMotion = useReducedMotion();
  const isDisabled = disabled || reducedMotion;

  return (
    <span
      className={`inline-block font-medium ${
        isDisabled
          ? dark
            ? 'text-[#E9EEF2]'
            : 'text-[#23272B]'
          : dark
            ? 'shiny-text-sweep-dark'
            : 'shiny-text-sweep'
      } ${className}`}
      style={!isDisabled ? { animationDuration: `${speed}s` } : undefined}
    >
      {text}
    </span>
  );
};

export default ShinyText;
