import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface CrosshairProps {
  color?: string;
  containerRef: React.RefObject<HTMLElement | null>;
}

export const Crosshair: React.FC<CrosshairProps> = ({
  color = 'rgba(255, 217, 160, 0.42)',
  containerRef,
}) => {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const hLineRef = useRef<HTMLDivElement | null>(null);
  const vLineRef = useRef<HTMLDivElement | null>(null);
  const reticleRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  useEffect(() => {
    if (reducedMotion) return;
    const container = containerRef.current;
    if (!container) return;

    // Disable on touch-primary devices
    if (window.matchMedia?.('(pointer: coarse)').matches) return;

    let rafId = 0;

    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;

      if (!inside) {
        setVisible(false);
        return;
      }

      setVisible(true);
      posRef.current.tx = e.clientX - rect.left;
      posRef.current.ty = e.clientY - rect.top;
    };

    const onLeave = () => setVisible(false);

    const loop = () => {
      posRef.current.x += (posRef.current.tx - posRef.current.x) * 0.22;
      posRef.current.y += (posRef.current.ty - posRef.current.y) * 0.22;

      if (hLineRef.current) {
        hLineRef.current.style.transform = `translate3d(0, ${posRef.current.y}px, 0)`;
      }
      if (vLineRef.current) {
        vLineRef.current.style.transform = `translate3d(${posRef.current.x}px, 0, 0)`;
      }
      if (reticleRef.current) {
        reticleRef.current.style.transform = `translate3d(${posRef.current.x - 14}px, ${posRef.current.y - 14}px, 0)`;
      }
      rafId = requestAnimationFrame(loop);
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    container.addEventListener('mouseleave', onLeave);
    rafId = requestAnimationFrame(loop);

    return () => {
      window.removeEventListener('mousemove', onMove);
      container.removeEventListener('mouseleave', onLeave);
      cancelAnimationFrame(rafId);
    };
  }, [containerRef, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-30 overflow-hidden transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        ref={hLineRef}
        className="absolute left-0 top-0 h-px w-full will-change-transform"
        style={{ backgroundColor: color }}
      />
      <div
        ref={vLineRef}
        className="absolute left-0 top-0 h-full w-px will-change-transform"
        style={{ backgroundColor: color }}
      />
      <div
        ref={reticleRef}
        className="absolute left-0 top-0 h-7 w-7 rounded-full border will-change-transform"
        style={{ borderColor: '#E5383B' }}
      />
    </div>
  );
};

export default Crosshair;
