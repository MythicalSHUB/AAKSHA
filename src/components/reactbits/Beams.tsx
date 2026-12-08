import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface BeamsProps {
  beamWidth?: number;
  beamHeight?: number;
  beamNumber?: number;
  lightColor?: string;
  speed?: number;
  noiseIntensity?: number;
  scale?: number;
  rotation?: number;
  className?: string;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * React Bits `Beams` background (reactbits.dev/backgrounds/beams)
 * Renders flowing, softly feathered tilted metallic/optical studio light ribbons
 * in warm camera light with smooth organic undulation.
 */
export const Beams: React.FC<BeamsProps> = ({
  beamWidth = 2.4,
  beamNumber = 12,
  lightColor = '#FFD9A0',
  speed = 1.6,
  rotation = 18,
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

    const [r, g, b] = hexToRgb(lightColor);
    let width = 0;
    let height = 0;
    let inView = true;
    let rafId = 0;

    // Pre-build a soft horizontal Gaussian ribbon texture for silky zero-edge beams
    const ribbonTex = document.createElement('canvas');
    ribbonTex.width = 128;
    ribbonTex.height = 16;
    const rctx = ribbonTex.getContext('2d')!;
    const rg = rctx.createLinearGradient(0, 0, 128, 0);
    rg.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
    rg.addColorStop(0.25, `rgba(${r}, ${g}, ${b}, 0.14)`);
    rg.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.9)`);
    rg.addColorStop(0.75, `rgba(${r}, ${g}, ${b}, 0.14)`);
    rg.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    rctx.fillStyle = rg;
    rctx.fillRect(0, 0, 128, 16);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const draw = (t: number) => {
      ctx.clearRect(0, 0, width, height);

      // Deep dark studio vignette base
      const diag = Math.hypot(width, height);
      const rad = (rotation * Math.PI) / 180;

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(rad);
      ctx.globalCompositeOperation = 'screen';

      const totalSpan = diag * 1.15;
      const step = totalSpan / Math.max(1, beamNumber);

      for (let i = 0; i < beamNumber; i++) {
        const baseX = -totalSpan / 2 + (i + 0.5) * step;
        const phase = i * 0.93;
        const wave = reducedMotion
          ? 0
          : Math.sin(t * speed * 0.45 + phase) * 26 + Math.cos(t * speed * 0.28 + phase * 1.7) * 14;

        const wPx = (step * 0.52) * (beamWidth / 2.2) * (0.7 + 0.3 * Math.sin(phase * 1.4));
        const shimmer = reducedMotion
          ? 0.085
          : 0.055 + 0.055 * (0.5 + 0.5 * Math.sin(t * speed * 0.65 + phase * 1.3));

        // Center beams softly stronger, edges fall off cleanly
        const distNorm = Math.abs((i / Math.max(1, beamNumber - 1)) * 2 - 1);
        const edgeFade = 1 - distNorm * 0.52;

        ctx.globalAlpha = shimmer * edgeFade;
        ctx.drawImage(ribbonTex, baseX + wave - wPx / 2, -diag * 0.65, wPx, diag * 1.3);
      }
      ctx.restore();

      // Soft vertical studio vignette so edges stay pure obsidian #0E1114
      const topMask = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        width * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      topMask.addColorStop(0, 'rgba(14, 17, 20, 0)');
      topMask.addColorStop(0.75, 'rgba(14, 17, 20, 0.45)');
      topMask.addColorStop(1, 'rgba(14, 17, 20, 0.92)');
      ctx.fillStyle = topMask;
      ctx.fillRect(0, 0, width, height);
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

    const start = performance.now();
    const tick = (now: number) => {
      if (inView) {
        draw((now - start) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      ro.disconnect();
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [beamNumber, beamWidth, lightColor, reducedMotion, rotation, speed]);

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

export default Beams;
