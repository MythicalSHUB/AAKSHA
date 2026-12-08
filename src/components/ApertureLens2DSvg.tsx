import React, { useMemo } from 'react';

export interface ApertureLens2DSvgProps {
  /** Normalized hero scroll progress 0 -> 1 (0..0.62 opens blades, 0.62..1 pushes forward) */
  progress: number;
  reducedMotion?: boolean;
  className?: string;
}

const BLADE_COUNT = 9;
const CX = 220;
const CY = 220;
const BEZEL_INNER_R = 112;
const PIVOT_R = 144;
const CLOSED_DEG = 48;

/**
 * Generates an SVG iris leaf path in pivot-local coordinates.
 * At 0deg rotation (open), inner radius is 118 > BEZEL_INNER_R (112), so 100% of every
 * blade hides behind the bezel. At CLOSED_DEG, every blade stays inside the barrel and
 * overlaps cleanly with zero perimeter gaps inside the r = 112 throat.
 */
function buildBladePath(): string {
  const rIn = 118;
  const rOut = 190;
  const tStart = -0.08;
  const tEnd = 1.24;
  const steps = 16;

  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const x = rIn * Math.cos(t) - PIVOT_R;
    const y = rIn * Math.sin(t);
    pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }

  for (let i = steps; i >= 0; i--) {
    const t = tStart + ((tEnd - tStart) * i) / steps;
    const x = rOut * Math.cos(t) - PIVOT_R;
    const y = rOut * Math.sin(t);
    pts.push(`L ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  pts.push('Z');
  return pts.join(' ');
}

export const ApertureLens2DSvg: React.FC<ApertureLens2DSvgProps> = ({
  progress,
  reducedMotion = false,
  className = '',
}) => {
  const bladePath = useMemo(() => buildBladePath(), []);

  const clamped = reducedMotion ? 0.62 : Math.max(0, Math.min(1, progress));
  const openT = Math.min(1, clamped / 0.62);
  const easedOpen = 1 - Math.pow(1 - openT, 2.3);
  const bladeDeg = (1 - easedOpen) * CLOSED_DEG;

  const pushT = Math.max(0, (clamped - 0.62) / 0.38);
  const easedPush = pushT * pushT * (3 - 2 * pushT);
  const scale = 1 + easedPush * 1.45;
  const opacity = 1 - easedPush * 0.85;

  return (
    <div
      className={`relative flex items-center justify-center ${className}`}
      style={{
        transform: `scale(${scale.toFixed(3)})`,
        opacity: Number(opacity.toFixed(3)),
        willChange: 'transform, opacity',
      }}
    >
      <svg
        viewBox="0 0 440 440"
        className="h-full w-full max-h-[380px] max-w-[380px] drop-shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="aaksha-barrel-grad" cx="50%" cy="35%" r="58%">
            <stop offset="0%" stopColor="#252B33" />
            <stop offset="68%" stopColor="#14181E" />
            <stop offset="100%" stopColor="#090C0F" />
          </radialGradient>
          <linearGradient id="aaksha-blade-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#20252C" />
            <stop offset="55%" stopColor="#13171C" />
            <stop offset="100%" stopColor="#0C0F13" />
          </linearGradient>
          <linearGradient id="aaksha-glass-glint" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#FFD9A0" stopOpacity="0.18" />
            <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.02" />
            <stop offset="100%" stopColor="#94C5FF" stopOpacity="0.1" />
          </linearGradient>
          <clipPath id="aaksha-iris-clip">
            <circle cx={CX} cy={CY} r={BEZEL_INNER_R} />
          </clipPath>
        </defs>

        {/* Outer metallic housing */}
        <circle cx={CX} cy={CY} r={204} fill="url(#aaksha-barrel-grad)" stroke="#2C333C" strokeWidth="2" />
        <circle cx={CX} cy={CY} r={190} fill="none" stroke="rgba(255,217,160,0.26)" strokeWidth="1.4" />
        <circle cx={CX} cy={CY} r={BEZEL_INNER_R} fill="#07090B" />

        {/* 9 overlapping satin-black iris blades clipped cleanly inside throat */}
        <g clipPath="url(#aaksha-iris-clip)">
          {Array.from({ length: BLADE_COUNT }).map((_, i) => {
            const thetaDeg = (i / BLADE_COUNT) * 360;
            const thetaRad = (thetaDeg * Math.PI) / 180;
            const px = CX + Math.cos(thetaRad) * PIVOT_R;
            const py = CY + Math.sin(thetaRad) * PIVOT_R;
            return (
              <g
                key={i}
                transform={`translate(${px.toFixed(1)}, ${py.toFixed(1)}) rotate(${(thetaDeg + bladeDeg).toFixed(2)})`}
              >
                <path
                  d={bladePath}
                  fill="url(#aaksha-blade-grad)"
                  stroke="rgba(238,241,244,0.14)"
                  strokeWidth="1.1"
                />
              </g>
            );
          })}

          {/* Subtle multi-coated optical glass sheen */}
          <circle cx={CX} cy={CY} r={BEZEL_INNER_R} fill="url(#aaksha-glass-glint)" />
        </g>

        {/* Inner chamfer & focal-length ring ticks */}
        <circle cx={CX} cy={CY} r={BEZEL_INNER_R} fill="none" stroke="rgba(255,217,160,0.3)" strokeWidth="1.6" />
        {Array.from({ length: 36 }).map((_, i) => {
          const a = (i / 36) * Math.PI * 2;
          const major = i % 3 === 0;
          const r0 = major ? 136 : 142;
          const r1 = 152;
          return (
            <line
              key={i}
              x1={CX + Math.cos(a) * r0}
              y1={CY + Math.sin(a) * r0}
              x2={CX + Math.cos(a) * r1}
              y2={CY + Math.sin(a) * r1}
              stroke={major ? 'rgba(238,241,244,0.52)' : 'rgba(238,241,244,0.18)'}
              strokeWidth={major ? 1.5 : 1}
            />
          );
        })}

        {/* Engraved optical markings */}
        <text
          x={CX}
          y={52}
          textAnchor="middle"
          fill="#EEF1F4"
          fontSize="11"
          fontWeight="600"
          letterSpacing="2"
        >
          AAKSHA 1:1.4 / 50MM
        </text>
        <text
          x={CX}
          y={396}
          textAnchor="middle"
          fill="#96A0AA"
          fontSize="10.5"
          fontWeight="600"
          letterSpacing="2"
        >
          f/1.4 · 2.8 · 5.6 · 11 · 16
        </text>
        <circle cx={CX} cy={30} r={3.5} fill="#E5383B" />
      </svg>
    </div>
  );
};

export default ApertureLens2DSvg;
