import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface SquaresProps {
  direction?: 'right' | 'left' | 'up' | 'down' | 'diagonal';
  speed?: number;
  borderColor?: string;
  squareSize?: number;
  hoverFillColor?: string;
  className?: string;
}

/**
 * React Bits `Squares` background (reactbits.dev/backgrounds/squares)
 * Drifting viewfinder calibration grid whose cells illuminate smoothly under the cursor.
 */
export const Squares: React.FC<SquaresProps> = ({
  direction = 'diagonal',
  speed = 0.35,
  borderColor = 'rgba(238, 241, 244, 0.065)',
  squareSize = 48,
  hoverFillColor = 'rgba(255, 217, 160, 0.12)',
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
    const offset = { x: 0, y: 0 };
    const hovered = { x: -1, y: -1 };

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      const startX = -((offset.x % squareSize) + squareSize) % squareSize;
      const startY = -((offset.y % squareSize) + squareSize) % squareSize;

      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;

      for (let x = startX; x < width + squareSize; x += squareSize) {
        for (let y = startY; y < height + squareSize; y += squareSize) {
          const col = Math.floor((x - startX) / squareSize);
          const row = Math.floor((y - startY) / squareSize);
          if (col === hovered.x && row === hovered.y) {
            ctx.fillStyle = hoverFillColor;
            ctx.fillRect(x, y, squareSize, squareSize);
          }
          ctx.strokeRect(x, y, squareSize, squareSize);
        }
      }

      // Soft radial vignette mask so grid melts smoothly into obsidian edges
      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.15,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.72
      );
      vignette.addColorStop(0, 'rgba(11, 14, 17, 0)');
      vignette.addColorStop(1, 'rgba(11, 14, 17, 0.94)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    };

    const onMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx < 0 || my < 0 || mx > rect.width || my > rect.height) {
        hovered.x = -1;
        hovered.y = -1;
        return;
      }
      const startX = -((offset.x % squareSize) + squareSize) % squareSize;
      const startY = -((offset.y % squareSize) + squareSize) % squareSize;
      hovered.x = Math.floor((mx - startX) / squareSize);
      hovered.y = Math.floor((my - startY) / squareSize);
    };

    resize();
    draw();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.01 }
    );
    io.observe(container);

    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const tick = () => {
      if (inView) {
        if (!reducedMotion) {
          const step = Math.max(speed, 0.1);
          if (direction === 'right') offset.x -= step;
          else if (direction === 'left') offset.x += step;
          else if (direction === 'up') offset.y += step;
          else if (direction === 'down') offset.y -= step;
          else {
            offset.x += step * 0.7;
            offset.y += step * 0.7;
          }
        }
        draw();
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      ro.disconnect();
      io.disconnect();
      window.removeEventListener('mousemove', onMouseMove);
      cancelAnimationFrame(rafId);
    };
  }, [borderColor, direction, hoverFillColor, reducedMotion, speed, squareSize]);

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

export default Squares;
