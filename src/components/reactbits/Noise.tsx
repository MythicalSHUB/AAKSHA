import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface NoiseProps {
  patternSize?: number;
  patternScaleX?: number;
  patternScaleY?: number;
  patternRefreshInterval?: number;
  patternAlpha?: number;
  className?: string;
}

export const Noise: React.FC<NoiseProps> = ({
  patternSize = 220,
  patternScaleX = 1,
  patternScaleY = 1,
  patternRefreshInterval = 4,
  patternAlpha = 14,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let frame = 0;
    let rafId = 0;

    const patternCanvas = document.createElement('canvas');
    patternCanvas.width = patternSize;
    patternCanvas.height = patternSize;
    const patternCtx = patternCanvas.getContext('2d');
    if (!patternCtx) return;

    const patternData = patternCtx.createImageData(patternSize, patternSize);

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      ctx.setTransform(patternScaleX, 0, 0, patternScaleY, 0, 0);
    };

    const drawGrain = () => {
      const buf = patternData.data;
      for (let i = 0; i < buf.length; i += 4) {
        const value = Math.random() * 255;
        buf[i] = value;
        buf[i + 1] = value;
        buf[i + 2] = value;
        buf[i + 3] = patternAlpha;
      }
      patternCtx.putImageData(patternData, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const pattern = ctx.createPattern(patternCanvas, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
    };

    resize();
    drawGrain();

    const loop = () => {
      if (frame % patternRefreshInterval === 0) {
        drawGrain();
      }
      frame++;
      rafId = window.requestAnimationFrame(loop);
    };

    window.addEventListener('resize', resize);
    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [patternAlpha, patternRefreshInterval, patternScaleX, patternScaleY, patternSize, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-10 h-full w-full ${className}`}
    />
  );
};

export default Noise;
