import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface ParticlesProps {
  particleCount?: number;
  particleColors?: string[];
  speed?: number;
  particleBaseSize?: number;
  moveParticlesOnHover?: boolean;
  particleHoverFactor?: number;
  alphaParticles?: boolean;
  className?: string;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  depth: number;
  color: string;
}

/**
 * React Bits `Particles` background (reactbits.dev/backgrounds/particles)
 * Floating atmospheric studio dust motes with subtle depth parallax on cursor move.
 */
export const Particles: React.FC<ParticlesProps> = ({
  particleCount = 65,
  particleColors = ['#FFD9A0', '#EEF1F4', '#E5383B'],
  speed = 0.22,
  particleBaseSize = 2.2,
  moveParticlesOnHover = true,
  particleHoverFactor = 18,
  alphaParticles = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let inView = true;
    let rafId = 0;
    let mx = 0;
    let my = 0;
    let smx = 0;
    let smy = 0;

    const motes: DustMote[] = [];

    const seedMotes = () => {
      motes.length = 0;
      for (let i = 0; i < particleCount; i++) {
        const depth = 0.35 + Math.random() * 0.85;
        motes.push({
          x: Math.random() * (width || 1200),
          y: Math.random() * (height || 800),
          vx: (Math.random() - 0.5) * speed * 24 * depth,
          vy: (-0.25 - Math.random() * 0.75) * speed * 22 * depth,
          size: particleBaseSize * (0.55 + Math.random() * 0.95) * depth,
          alpha: alphaParticles ? 0.14 + Math.random() * 0.42 : 0.45,
          depth,
          color: particleColors[i % particleColors.length],
        });
      }
    };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (motes.length === 0) seedMotes();
    };

    const draw = (dt: number) => {
      ctx.clearRect(0, 0, width, height);
      if (moveParticlesOnHover && !reducedMotion) {
        smx += (mx - smx) * 0.06;
        smy += (my - smy) * 0.06;
      }

      for (const m of motes) {
        if (!reducedMotion) {
          m.x += m.vx * dt;
          m.y += m.vy * dt;
          if (m.x < -10) m.x = width + 10;
          if (m.x > width + 10) m.x = -10;
          if (m.y < -10) m.y = height + 10;
          if (m.y > height + 10) m.y = -10;
        }

        const px = m.x + smx * particleHoverFactor * m.depth;
        const py = m.y + smy * particleHoverFactor * m.depth;

        ctx.globalAlpha = m.alpha;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(px, py, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        mx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        my = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      }
    };

    resize();
    draw(0);

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    if (moveParticlesOnHover && !reducedMotion) {
      window.addEventListener('mousemove', handleMouseMove, { passive: true });
    }

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (inView) {
        draw(dt);
      }
      rafId = requestAnimationFrame(tick);
    };

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    alphaParticles,
    moveParticlesOnHover,
    particleBaseSize,
    particleColors,
    particleCount,
    particleHoverFactor,
    reducedMotion,
    speed,
  ]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    >
      <canvas ref={canvasRef} className="h-full w-full" />
    </div>
  );
};

export default Particles;
