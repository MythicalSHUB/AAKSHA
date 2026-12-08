import React from 'react';
import type { HighlightMarkCategory, PhotoAnalysisResult } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface GreasePencilOverlayProps {
  imageUrl: string;
  imageAlt: string;
  analysis: PhotoAnalysisResult;
  highlight: HighlightMarkCategory;
  showMarks: boolean;
}

export const GreasePencilOverlay: React.FC<GreasePencilOverlayProps> = ({
  imageUrl,
  imageAlt,
  analysis,
  highlight,
  showMarks,
}) => {
  const reducedMotion = useReducedMotion();

  const { subjectBox, suggestedSubjectPoint, horizonTiltDeg, suggestedCrop, shortNote } =
    analysis.composition;
  const lightArrow = analysis.lighting.lightArrow;

  const isVisible = (cat: HighlightMarkCategory) =>
    highlight === 'all' || highlight === cat;

  const opacityFor = (cat: HighlightMarkCategory) => {
    if (!showMarks) return 0;
    if (highlight === 'all') return 1;
    return highlight === cat ? 1 : 0.16;
  };

  // Convert normalized 0-1 coordinates into a 1000 x 1000 SVG space
  const sx = subjectBox.x * 1000;
  const sy = subjectBox.y * 1000;
  const sw = subjectBox.w * 1000;
  const sh = subjectBox.h * 1000;
  const scx = sx + sw / 2;
  const scy = sy + sh / 2;
  const rx = Math.max(46, sw * 0.52);
  const ry = Math.max(46, sh * 0.52);

  // Hand-drawn slightly imperfect red grease-pencil ellipse path around subject
  const subjectCirclePath = `
    M ${scx - rx * 0.96} ${scy - ry * 0.12}
    C ${scx - rx * 1.02} ${scy - ry * 0.94}, ${scx + rx * 0.88} ${scy - ry * 1.05}, ${scx + rx * 0.99} ${scy - ry * 0.08}
    C ${scx + rx * 1.04} ${scy + ry * 0.95}, ${scx - rx * 0.86} ${scy + ry * 1.03}, ${scx - rx * 0.98} ${scy + ry * 0.1}
    C ${scx - rx * 0.99} ${scy - ry * 0.36}, ${scx - rx * 0.72} ${scy - ry * 0.84}, ${scx - rx * 0.3} ${scy - ry * 0.96}
  `;

  // Arrow from current subject center to suggested subject point
  const tx = suggestedSubjectPoint.x * 1000;
  const ty = suggestedSubjectPoint.y * 1000;
  const shiftDist = Math.hypot(tx - scx, ty - scy);
  const showMoveArrow = shiftDist > 42;
  const midX = (scx + tx) / 2;
  const midY = (scy + ty) / 2 - Math.min(60, shiftDist * 0.25);
  const arrowAngle = Math.atan2(ty - midY, tx - midX);
  const headLen = 22;
  const ah1x = tx - headLen * Math.cos(arrowAngle - 0.45);
  const ah1y = ty - headLen * Math.sin(arrowAngle - 0.45);
  const ah2x = tx - headLen * Math.cos(arrowAngle + 0.45);
  const ah2y = ty - headLen * Math.sin(arrowAngle + 0.45);

  // Horizon tilt line across middle of frame when tilt is notable
  const showHorizon = Math.abs(horizonTiltDeg) >= 1.5;
  const rad = (horizonTiltDeg * Math.PI) / 180;
  const hCenterY = 480;
  const hHalfSpan = 420;
  const hx1 = 500 - Math.cos(rad) * hHalfSpan;
  const hy1 = hCenterY - Math.sin(rad) * hHalfSpan;
  const hx2 = 500 + Math.cos(rad) * hHalfSpan;
  const hy2 = hCenterY + Math.sin(rad) * hHalfSpan;

  // Crop brackets
  const cx1 = suggestedCrop.x * 1000;
  const cy1 = suggestedCrop.y * 1000;
  const cx2 = (suggestedCrop.x + suggestedCrop.w) * 1000;
  const cy2 = (suggestedCrop.y + suggestedCrop.h) * 1000;
  const showCrop = suggestedCrop.w < 0.94 || suggestedCrop.h < 0.94;
  const cLen = 46;

  // Light direction arrow
  const lx1 = (lightArrow?.fromX ?? 0.14) * 1000;
  const ly1 = (lightArrow?.fromY ?? 0.14) * 1000;
  const lx2 = (lightArrow?.toX ?? 0.48) * 1000;
  const ly2 = (lightArrow?.toY ?? 0.46) * 1000;
  const lAngle = Math.atan2(ly2 - ly1, lx2 - lx1);
  const lh1x = lx2 - 22 * Math.cos(lAngle - 0.45);
  const lh1y = ly2 - 22 * Math.sin(lAngle - 0.45);
  const lh2x = lx2 - 22 * Math.cos(lAngle + 0.45);
  const lh2y = ly2 - 22 * Math.sin(lAngle + 0.45);

  // Safe note anchor near suggested target
  const noteX = Math.max(70, Math.min(690, tx - 40));
  const noteY = Math.max(95, Math.min(890, ty + 48));

  return (
    <div className="relative overflow-hidden rounded-sm border border-[#8E98A1]/50 bg-[#1C2126]">
      <img
        src={imageUrl}
        alt={imageAlt}
        referrerPolicy="no-referrer"
        className="block max-h-[68vh] w-full object-contain"
      />

      {/* Grease-pencil SVG overlay mapped directly onto photo coordinates */}
      <svg
        viewBox="0 0 1000 1000"
        preserveAspectRatio="none"
        aria-label="Red grease-pencil coaching overlay on photograph"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* 1. Lighting direction arrow & rays */}
        <g
          style={{
            opacity: opacityFor('lighting'),
            transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
          }}
        >
          <circle
            cx={lx1}
            cy={ly1}
            r="22"
            fill="none"
            stroke="#D7262E"
            strokeWidth={highlight === 'lighting' ? 7 : 5}
            strokeDasharray="10 6"
          />
          <line
            x1={lx1}
            y1={ly1}
            x2={lx2}
            y2={ly2}
            stroke="#D7262E"
            strokeWidth={highlight === 'lighting' ? 7 : 5}
            strokeLinecap="round"
            style={{ ['--stroke-len' as string]: 600 }}
            className={!reducedMotion ? 'animate-grease-draw' : ''}
          />
          <path
            d={`M ${lh1x} ${lh1y} L ${lx2} ${ly2} L ${lh2x} ${lh2y}`}
            fill="none"
            stroke="#D7262E"
            strokeWidth={highlight === 'lighting' ? 7 : 5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g transform={`translate(${Math.max(30, Math.min(720, lx1 - 12))}, ${Math.max(54, ly1 + 52)})`}>
            <rect x="-8" y="-26" width="168" height="36" rx="4" fill="#1C2126" fillOpacity="0.78" />
            <text x="4" y="-1" fill="#F5F8FA" className="font-hand" fontSize="24" fontWeight="700">
              light: {analysis.lighting.direction.slice(0, 14)}
            </text>
          </g>
        </g>

        {/* 2. Composition: subject circle, move arrow, crop brackets, horizon tilt */}
        <g
          style={{
            opacity: isVisible('composition') || isVisible('pose') ? opacityFor(isVisible('pose') && highlight === 'pose' ? 'pose' : 'composition') : 0.16,
            transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
          }}
        >
          {/* Subject circle */}
          <path
            d={subjectCirclePath}
            fill="none"
            stroke="#D7262E"
            strokeWidth={highlight === 'composition' || highlight === 'pose' ? 7 : 5.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ ['--stroke-len' as string]: 1800 }}
            className={!reducedMotion ? 'animate-grease-draw' : ''}
          />

          {/* Move subject arrow */}
          {showMoveArrow && (
            <>
              <path
                d={`M ${scx} ${scy} Q ${midX} ${midY} ${tx} ${ty}`}
                fill="none"
                stroke="#D7262E"
                strokeWidth={highlight === 'composition' ? 7 : 5}
                strokeLinecap="round"
                style={{ ['--stroke-len' as string]: 700, animationDelay: '0.2s' }}
                className={!reducedMotion ? 'animate-grease-draw' : ''}
              />
              <path
                d={`M ${ah1x} ${ah1y} L ${tx} ${ty} L ${ah2x} ${ah2y}`}
                fill="none"
                stroke="#D7262E"
                strokeWidth={highlight === 'composition' ? 7 : 5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx={tx} cy={ty} r="10" fill="#D7262E" />
            </>
          )}

          {/* Suggested crop corner brackets */}
          {showCrop && (
            <path
              d={`
                M ${cx1} ${cy1 + cLen} L ${cx1} ${cy1} L ${cx1 + cLen} ${cy1}
                M ${cx2 - cLen} ${cy1} L ${cx2} ${cy1} L ${cx2} ${cy1 + cLen}
                M ${cx1} ${cy2 - cLen} L ${cx1} ${cy2} L ${cx1 + cLen} ${cy2}
                M ${cx2 - cLen} ${cy2} L ${cx2} ${cy2} L ${cx2} ${cy2 - cLen}
              `}
              fill="none"
              stroke="#D7262E"
              strokeWidth={highlight === 'composition' ? 7 : 4.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Handwritten short note */}
          {analysis.composition.shortNote && (
            <g transform={`translate(${noteX}, ${noteY})`}>
              <rect x="-10" y="-28" width="265" height="40" rx="4" fill="#1C2126" fillOpacity="0.82" />
              <text x="4" y="0" fill="#F5F8FA" className="font-hand" fontSize="26" fontWeight="700">
                {analysis.composition.shortNote.slice(0, 26)}
              </text>
            </g>
          )}
        </g>

        {/* 3. Horizon tilt & camera position guide */}
        <g
          style={{
            opacity: highlight === 'camera' || highlight === 'composition' || highlight === 'all' ? (showMarks ? 1 : 0) : 0.16,
            transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
          }}
        >
          {showHorizon && (
            <>
              {/* Level reference dashed guide */}
              <line
                x1="80"
                y1={hCenterY}
                x2="920"
                y2={hCenterY}
                stroke="#F5F8FA"
                strokeOpacity="0.6"
                strokeWidth="2.5"
                strokeDasharray="12 10"
              />
              {/* Tilted red grease-pencil horizon line */}
              <line
                x1={hx1}
                y1={hy1}
                x2={hx2}
                y2={hy2}
                stroke="#D7262E"
                strokeWidth={highlight === 'camera' ? 7.5 : 5}
                strokeLinecap="round"
              />
              <g transform={`translate(560, ${Math.max(80, hCenterY - 24)})`}>
                <rect x="-8" y="-28" width="175" height="38" rx="4" fill="#1C2126" fillOpacity="0.82" />
                <text x="4" y="-1" fill="#F5F8FA" className="font-hand" fontSize="25" fontWeight="700">
                  tilt {horizonTiltDeg > 0 ? `+${horizonTiltDeg}°` : `${horizonTiltDeg}°`}
                </text>
              </g>
            </>
          )}

          {/* Camera angle prompt tag when Camera card is highlighted */}
          {highlight === 'camera' && (
            <g transform="translate(52, 905)">
              <rect x="-8" y="-32" width="440" height="44" rx="4" fill="#1C2126" fillOpacity="0.88" />
              <text x="6" y="-2" fill="#F5F8FA" className="font-hand" fontSize="26" fontWeight="700">
                {analysis.camera.suggestedAngle.slice(0, 38)}
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};

export default GreasePencilOverlay;
