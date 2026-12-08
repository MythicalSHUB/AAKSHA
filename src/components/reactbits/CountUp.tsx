import React, { useEffect, useRef, useState } from 'react';
import { useMotionValue, useSpring } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface CountUpProps {
  to: number;
  from?: number;
  direction?: 'up' | 'down';
  delay?: number;
  duration?: number;
  className?: string;
  startWhen?: boolean;
  separator?: string;
  onStart?: () => void;
  onEnd?: () => void;
}

export const CountUp: React.FC<CountUpProps> = ({
  to,
  from = 0,
  direction = 'up',
  delay = 0,
  duration = 0.9,
  className = '',
  startWhen = true,
  separator = '',
  onStart,
  onEnd,
}) => {
  const reducedMotion = useReducedMotion();
  const startVal = direction === 'down' ? to : from;
  const targetVal = direction === 'down' ? from : to;

  const [display, setDisplay] = useState<string>(() =>
    reducedMotion ? String(targetVal) : String(startVal)
  );
  const motionVal = useMotionValue(startVal);
  const damping = 20 + 40 * (1 / Math.max(0.2, duration));
  const stiffness = 100 * (1 / Math.max(0.2, duration));
  const springVal = useSpring(motionVal, { damping, stiffness });
  const completedRef = useRef(false);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(String(targetVal));
      return;
    }

    if (!startWhen) return;
    completedRef.current = false;

    const timer = window.setTimeout(() => {
      onStart?.();
      motionVal.set(targetVal);
    }, delay * 1000);

    return () => window.clearTimeout(timer);
  }, [delay, motionVal, onStart, reducedMotion, startWhen, targetVal]);

  useEffect(() => {
    if (reducedMotion) return;
    const unsubscribe = springVal.on('change', (latest) => {
      const rounded = Math.round(latest);
      const formatted = separator
        ? rounded.toLocaleString('en-US').replace(/,/g, separator)
        : String(rounded);
      setDisplay(formatted);
      if (!completedRef.current && Math.abs(latest - targetVal) < 0.08) {
        completedRef.current = true;
        setDisplay(String(targetVal));
        onEnd?.();
      }
    });
    return () => unsubscribe();
  }, [onEnd, reducedMotion, separator, springVal, targetVal]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
};

export default CountUp;
