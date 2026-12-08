import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { HighlightMarkCategory, PhotoAnalysisResult } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';

interface GreasePencilOverlayProps {
  imageUrl: string;
  imageAlt: string;
  analysis: PhotoAnalysisResult;
  highlight: HighlightMarkCategory;
  showMarks: boolean;
  onSelectCategory?: (category: HighlightMarkCategory) => void;
}

interface PinCandidate {
  id: HighlightMarkCategory;
  label: string;
  xPct: number;
  yPct: number;
  accent: 'gold' | 'red' | 'white';
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function safeNorm(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  if (val > 1.5 && val <= 100) return clamp(val / 100, 0.02, 0.98);
  if (val > 100) return clamp(val / 1000, 0.02, 0.98);
  return clamp(val, 0.02, 0.98);
}

/**
 * Separates interactive HTML pin labels so they never collide on portrait or landscape frames.
 */
function resolvePinCollisions(pins: PinCandidate[]): PinCandidate[] {
  const placed = pins.map((p) => ({
    ...p,
    xPct: clamp(p.xPct, 16, 84),
    yPct: clamp(p.yPct, 10, 88),
  }));

  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const dx = Math.abs(placed[i].xPct - placed[j].xPct);
        const dy = Math.abs(placed[i].yPct - placed[j].yPct);
        if (dx < 28 && dy < 13) {
          const push = (14 - dy) * 0.6;
          if (placed[i].yPct <= placed[j].yPct) {
            placed[i].yPct = clamp(placed[i].yPct - push, 9, 88);
            placed[j].yPct = clamp(placed[j].yPct + push, 9, 88);
          } else {
            placed[i].yPct = clamp(placed[i].yPct + push, 9, 88);
            placed[j].yPct = clamp(placed[j].yPct - push, 9, 88);
          }
        }
      }
    }
  }
  return placed;
}

export const GreasePencilOverlay: React.FC<GreasePencilOverlayProps> = ({
  imageUrl,
  imageAlt,
  analysis,
  highlight,
  showMarks,
  onSelectCategory,
}) => {
  const reducedMotion = useReducedMotion();
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 1000, h: 1000 });

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
    }
  }, [imageUrl]);

  const handleImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget;
    if (el.naturalWidth > 0 && el.naturalHeight > 0) {
      setNaturalSize({ w: el.naturalWidth, h: el.naturalHeight });
    }
  };

  // True aspect-preserving SVG coordinate space matching the exact rendered photo (zero stretch)
  const vbW = 1000;
  const aspect = naturalSize.w / Math.max(1, naturalSize.h);
  const vbH = Math.max(250, Math.min(3000, Math.round(vbW / aspect)));
  const unit = Math.min(vbW, vbH) / 1000;

  const { subjectBox, suggestedSubjectPoint, horizonTiltDeg, suggestedCrop, shortNote } =
    analysis.composition;
  const lightArrow = analysis.lighting.lightArrow;

  const opacityFor = (cat: HighlightMarkCategory) => {
    if (!showMarks) return 0;
    if (highlight === 'all') return 0.92;
    if (highlight === 'pose' && cat === 'composition') return 0.95;
    return highlight === cat ? 1 : 0.1;
  };

  // Normalized coordinates safely mapped into exact image aspect coordinates
  const sxN = safeNorm(subjectBox?.x, 0.28);
  const syN = safeNorm(subjectBox?.y, 0.2);
  const swN = clamp(safeNorm(subjectBox?.w, 0.44), 0.12, 0.92);
  const shN = clamp(safeNorm(subjectBox?.h, 0.56), 0.12, 0.92);
  const scxN = clamp(sxN + swN / 2, 0.08, 0.92);
  const scyN = clamp(syN + shN / 2, 0.08, 0.92);

  const sx = sxN * vbW;
  const sy = syN * vbH;
  const sw = swN * vbW;
  const sh = shN * vbH;
  const scx = scxN * vbW;
  const scy = scyN * vbH;
  const rx = Math.max(46 * unit, sw * 0.52);
  const ry = Math.max(46 * unit, sh * 0.52);

  // Hand-drawn subtle grease-pencil outline around subject
  const subjectCirclePath = `
    M ${scx - rx * 0.96} ${scy - ry * 0.12}
    C ${scx - rx * 1.02} ${scy - ry * 0.92}, ${scx + rx * 0.88} ${scy - ry * 1.02}, ${scx + rx * 0.98} ${scy - ry * 0.08}
    C ${scx + rx * 1.02} ${scy + ry * 0.92}, ${scx - rx * 0.88} ${scy + ry * 1.02}, ${scx - rx * 0.97} ${scy + ry * 0.09}
  `;

  // Suggested subject placement shift arrow
  const txN = safeNorm(suggestedSubjectPoint?.x, scxN);
  const tyN = safeNorm(suggestedSubjectPoint?.y, scyN);
  const tx = txN * vbW;
  const ty = tyN * vbH;
  const shiftDist = Math.hypot(tx - scx, ty - scy);
  const showMoveArrow = shiftDist > 56 * unit;
  const midX = (scx + tx) / 2;
  const midY = (scy + ty) / 2 - Math.min(48 * unit, shiftDist * 0.22);
  const arrowAngle = Math.atan2(ty - midY, tx - midX);
  const headLen = 22 * unit;
  const ah1x = tx - headLen * Math.cos(arrowAngle - 0.45);
  const ah1y = ty - headLen * Math.sin(arrowAngle - 0.45);
  const ah2x = tx - headLen * Math.cos(arrowAngle + 0.45);
  const ah2y = ty - headLen * Math.sin(arrowAngle + 0.45);

  // Horizon tilt guide across middle 78% of the photo
  const tilt = typeof horizonTiltDeg === 'number' && Number.isFinite(horizonTiltDeg) ? horizonTiltDeg : 0;
  const showHorizon = Math.abs(tilt) >= 1.5;
  const rad = (clamp(tilt, -20, 20) * Math.PI) / 180;
  const hCenterX = vbW * 0.5;
  const hCenterY = vbH * 0.52;
  const hHalfSpan = vbW * 0.38;
  const hx1 = hCenterX - Math.cos(rad) * hHalfSpan;
  const hy1 = hCenterY - Math.sin(rad) * hHalfSpan;
  const hx2 = hCenterX + Math.cos(rad) * hHalfSpan;
  const hy2 = hCenterY + Math.sin(rad) * hHalfSpan;

  // Crop L-brackets
  const cropXN = safeNorm(suggestedCrop?.x, 0.04);
  const cropYN = safeNorm(suggestedCrop?.y, 0.04);
  const cropWN = clamp(safeNorm(suggestedCrop?.w, 0.92), 0.25, 0.98 - cropXN);
  const cropHN = clamp(safeNorm(suggestedCrop?.h, 0.92), 0.25, 0.98 - cropYN);
  const cx1 = cropXN * vbW;
  const cy1 = cropYN * vbH;
  const cx2 = (cropXN + cropWN) * vbW;
  const cy2 = (cropYN + cropHN) * vbH;
  const showCrop = cropWN < 0.94 || cropHN < 0.94;
  const cLen = 46 * unit;

  // Light direction ray (Warm Gold so light never blends into red framing marks)
  const lx1N = safeNorm(lightArrow?.fromX, 0.16);
  const ly1N = safeNorm(lightArrow?.fromY, 0.16);
  const lx2N = safeNorm(lightArrow?.toX, scxN);
  const ly2N = safeNorm(lightArrow?.toY, scyN);
  const lx1 = lx1N * vbW;
  const ly1 = ly1N * vbH;
  const lx2 = lx2N * vbW;
  const ly2 = ly2N * vbH;
  const lAngle = Math.atan2(ly2 - ly1, lx2 - lx1);
  const lHead = 22 * unit;
  const lh1x = lx2 - lHead * Math.cos(lAngle - 0.45);
  const lh1y = ly2 - lHead * Math.sin(lAngle - 0.45);
  const lh2x = lx2 - lHead * Math.cos(lAngle + 0.45);
  const lh2y = ly2 - lHead * Math.sin(lAngle + 0.45);

  // Interactive non-overlapping HTML pins positioned in exact photo percentage coordinates
  const pins = useMemo(() => {
    const raw: PinCandidate[] = [
      {
        id: 'lighting',
        label: `Light: ${analysis.lighting.direction}`,
        xPct: lx1N * 100,
        yPct: ly1N * 100,
        accent: 'gold',
      },
      {
        id: 'composition',
        label: showCrop ? 'Suggested crop' : 'Subject framing',
        xPct: clamp((showCrop ? cropXN + cropWN * 0.5 : scxN) * 100, 18, 82),
        yPct: clamp((showCrop ? cropYN + 0.04 : Math.max(0.08, syN - 0.03)) * 100, 10, 86),
        accent: 'red',
      },
    ];

    if (showHorizon) {
      raw.push({
        id: 'camera',
        label: `Horizon ${tilt > 0 ? `+${tilt.toFixed(1)}°` : `${tilt.toFixed(1)}°`}`,
        xPct: 74,
        yPct: 52,
        accent: 'white',
      });
    }

    return resolvePinCollisions(raw);
  }, [analysis.lighting.direction, cropWN, cropXN, cropYN, lx1N, ly1N, scxN, showCrop, showHorizon, syN, tilt]);

  // Focused plain-English caption tucked neatly at bottom of frame when inspecting a single layer
  const focusedCallout = useMemo(() => {
    if (!showMarks || highlight === 'all') return null;
    if (highlight === 'lighting') {
      return {
        eyebrow: `Light · ${analysis.lighting.condition}`,
        text: analysis.lighting.fixes[0] || analysis.lighting.explanation,
        accent: '#FFD9A0',
      };
    }
    if (highlight === 'composition') {
      return {
        eyebrow: 'Framing & crop',
        text: shortNote || analysis.composition.fixes[0] || analysis.topFix,
        accent: '#E5383B',
      };
    }
    if (highlight === 'camera') {
      return {
        eyebrow: `Camera angle · ${analysis.camera.suggestedAngle}`,
        text: analysis.camera.moveInstruction || analysis.camera.distanceAdvice,
        accent: '#EEF1F4',
      };
    }
    if (highlight === 'pose' && analysis.pose.applicable) {
      const firstPose = analysis.pose.suggestions[0];
      return {
        eyebrow: firstPose ? `Pose · ${firstPose.name}` : 'Pose direction',
        text: firstPose?.steps[0] || analysis.topFix,
        accent: '#E5383B',
      };
    }
    return null;
  }, [analysis, highlight, shortNote, showMarks]);

  const showCropPreviewScrim = showMarks && showCrop && highlight === 'composition';

  return (
    <div className="flex items-center justify-center rounded-lg bg-[#11151A] p-2 sm:p-4">
      {/* Shrink-wrapped exact image bounds so SVG & pins NEVER spill onto dark letterbox margins */}
      <div className="relative inline-block max-w-full overflow-hidden rounded-[3px] leading-none shadow-2xl ring-1 ring-white/10">
        <img
          ref={imgRef}
          src={imageUrl}
          alt={imageAlt}
          onLoad={handleImgLoad}
          referrerPolicy="no-referrer"
          className="block max-h-[62vh] max-w-full h-auto w-auto select-none"
        />

        {/* Aspect-locked crisp vector coaching overlay */}
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          preserveAspectRatio="xMidYMid meet"
          aria-label="Coaching overlay marks drawn accurately over the photograph"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {/* Optional dark crop preview mask outside suggested crop when Framing is spotlighted */}
          {showCropPreviewScrim && (
            <g fill="#0A0C0F" fillOpacity="0.46">
              <rect x="0" y="0" width={vbW} height={Math.max(0, cy1)} />
              <rect x="0" y={cy2} width={vbW} height={Math.max(0, vbH - cy2)} />
              <rect x="0" y={cy1} width={Math.max(0, cx1)} height={Math.max(0, cy2 - cy1)} />
              <rect x={cx2} y={cy1} width={Math.max(0, vbW - cx2)} height={Math.max(0, cy2 - cy1)} />
            </g>
          )}

          {/* 1. Light direction ray (Warm Gold) */}
          <g
            style={{
              opacity: opacityFor('lighting'),
              transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
            }}
          >
            {/* Dark drop shadow stroke behind gold line so it reads cleanly on bright skies too */}
            <line
              x1={lx1}
              y1={ly1}
              x2={lx2}
              y2={ly2}
              stroke="#0A0C0F"
              strokeOpacity="0.55"
              strokeWidth={(highlight === 'lighting' ? 9 : 6.5) * unit}
              strokeLinecap="round"
            />
            <circle
              cx={lx1}
              cy={ly1}
              r={20 * unit}
              fill="#0A0C0F"
              fillOpacity="0.35"
              stroke="#FFD9A0"
              strokeWidth={(highlight === 'lighting' ? 5.5 : 4) * unit}
              strokeDasharray={`${8 * unit} ${5 * unit}`}
            />
            <circle cx={lx1} cy={ly1} r={5.5 * unit} fill="#FFD9A0" />
            <line
              x1={lx1}
              y1={ly1}
              x2={lx2}
              y2={ly2}
              stroke="#FFD9A0"
              strokeWidth={(highlight === 'lighting' ? 5.5 : 4) * unit}
              strokeLinecap="round"
              strokeDasharray={`${12 * unit} ${8 * unit}`}
            />
            <path
              d={`M ${lh1x} ${lh1y} L ${lx2} ${ly2} L ${lh2x} ${lh2y}`}
              fill="none"
              stroke="#FFD9A0"
              strokeWidth={(highlight === 'lighting' ? 5.5 : 4) * unit}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          {/* 2. Framing: subject outline, target shift arrow, and crop L-brackets (Grease-Pencil Red) */}
          <g
            style={{
              opacity: opacityFor('composition'),
              transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
            }}
          >
            {/* Subtle dark backing stroke for contrast against bright or busy photos */}
            <path
              d={subjectCirclePath}
              fill="none"
              stroke="#0A0C0F"
              strokeOpacity="0.35"
              strokeWidth={(highlight === 'composition' || highlight === 'pose' ? 8.5 : 6.5) * unit}
              strokeLinecap="round"
            />
            <path
              d={subjectCirclePath}
              fill="none"
              stroke="#E5383B"
              strokeWidth={(highlight === 'composition' || highlight === 'pose' ? 5.5 : 4) * unit}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ ['--stroke-len' as string]: 2400 }}
              className={!reducedMotion ? 'animate-grease-draw' : ''}
            />

            {showMoveArrow && (
              <>
                <path
                  d={`M ${scx} ${scy} Q ${midX} ${midY} ${tx} ${ty}`}
                  fill="none"
                  stroke="#0A0C0F"
                  strokeOpacity="0.45"
                  strokeWidth={7 * unit}
                  strokeLinecap="round"
                />
                <path
                  d={`M ${scx} ${scy} Q ${midX} ${midY} ${tx} ${ty}`}
                  fill="none"
                  stroke="#E5383B"
                  strokeWidth={(highlight === 'composition' ? 5.5 : 4.2) * unit}
                  strokeLinecap="round"
                />
                <path
                  d={`M ${ah1x} ${ah1y} L ${tx} ${ty} L ${ah2x} ${ah2y}`}
                  fill="none"
                  stroke="#E5383B"
                  strokeWidth={(highlight === 'composition' ? 5.5 : 4.2) * unit}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={tx}
                  cy={ty}
                  r={10 * unit}
                  fill="#E5383B"
                  stroke="#FFFFFF"
                  strokeWidth={2.5 * unit}
                />
              </>
            )}

            {showCrop && (
              <>
                <rect
                  x={cx1}
                  y={cy1}
                  width={Math.max(0, cx2 - cx1)}
                  height={Math.max(0, cy2 - cy1)}
                  fill="none"
                  stroke="#E5383B"
                  strokeOpacity={highlight === 'composition' ? 0.55 : 0.28}
                  strokeWidth={2 * unit}
                  strokeDasharray={`${8 * unit} ${8 * unit}`}
                />
                <path
                  d={`
                    M ${cx1} ${cy1 + cLen} L ${cx1} ${cy1} L ${cx1 + cLen} ${cy1}
                    M ${cx2 - cLen} ${cy1} L ${cx2} ${cy1} L ${cx2} ${cy1 + cLen}
                    M ${cx1} ${cy2 - cLen} L ${cx1} ${cy2} L ${cx1 + cLen} ${cy2}
                    M ${cx2 - cLen} ${cy2} L ${cx2} ${cy2} L ${cx2} ${cy2 - cLen}
                  `}
                  fill="none"
                  stroke="#0A0C0F"
                  strokeOpacity="0.45"
                  strokeWidth={8.5 * unit}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={`
                    M ${cx1} ${cy1 + cLen} L ${cx1} ${cy1} L ${cx1 + cLen} ${cy1}
                    M ${cx2 - cLen} ${cy1} L ${cx2} ${cy1} L ${cx2} ${cy1 + cLen}
                    M ${cx1} ${cy2 - cLen} L ${cx1} ${cy2} L ${cx1 + cLen} ${cy2}
                    M ${cx2 - cLen} ${cy2} L ${cx2} ${cy2} L ${cx2} ${cy2 - cLen}
                  `}
                  fill="none"
                  stroke="#E5383B"
                  strokeWidth={(highlight === 'composition' ? 6 : 4.5) * unit}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </>
            )}
          </g>

          {/* 3. Horizon level reference vs actual tilt (Camera) */}
          {showHorizon && (
            <g
              style={{
                opacity: opacityFor('camera'),
                transition: reducedMotion ? 'none' : 'opacity 0.22s ease',
              }}
            >
              {/* True level dashed white line */}
              <line
                x1={hCenterX - hHalfSpan}
                y1={hCenterY}
                x2={hCenterX + hHalfSpan}
                y2={hCenterY}
                stroke="#0A0C0F"
                strokeOpacity="0.45"
                strokeWidth={5 * unit}
                strokeDasharray={`${14 * unit} ${10 * unit}`}
              />
              <line
                x1={hCenterX - hHalfSpan}
                y1={hCenterY}
                x2={hCenterX + hHalfSpan}
                y2={hCenterY}
                stroke="#FFFFFF"
                strokeOpacity="0.92"
                strokeWidth={2.8 * unit}
                strokeDasharray={`${14 * unit} ${10 * unit}`}
              />
              {/* Tilted current horizon */}
              <line
                x1={hx1}
                y1={hy1}
                x2={hx2}
                y2={hy2}
                stroke="#E5383B"
                strokeWidth={(highlight === 'camera' ? 5.5 : 4) * unit}
                strokeLinecap="round"
              />
              <circle
                cx={hCenterX}
                cy={hCenterY}
                r={5 * unit}
                fill="#FFFFFF"
                stroke="#0A0C0F"
                strokeWidth={2 * unit}
              />
            </g>
          )}
        </svg>

        {/* Crisp, un-stretched interactive HTML marker tags (collision-free) */}
        {showMarks && (
          <div className="pointer-events-none absolute inset-0">
            {pins.map((pin) => {
              const isSelected = highlight === pin.id;
              const isDimmed = highlight !== 'all' && !isSelected;
              const dotColor =
                pin.accent === 'gold'
                  ? 'bg-[#FFD9A0]'
                  : pin.accent === 'red'
                    ? 'bg-[#E5383B]'
                    : 'bg-white';

              return (
                <button
                  key={pin.id}
                  type="button"
                  onClick={() => onSelectCategory?.(isSelected ? 'all' : pin.id)}
                  style={{
                    left: `${pin.xPct}%`,
                    top: `${pin.yPct}%`,
                    opacity: isDimmed ? 0.28 : 1,
                  }}
                  className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-105 sm:px-2 sm:py-1 sm:text-[11px] ${
                    isSelected
                      ? 'border-white bg-[#0A0C0F]/95 text-white ring-2 ring-white/25'
                      : 'border-white/20 bg-[#0A0C0F]/82 text-[#EEF1F4] hover:border-white/50'
                  }`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} aria-hidden="true" />
                  <span className="max-w-[104px] truncate sm:max-w-[140px]">{pin.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Focused single-category coaching note anchored cleanly at bottom edge */}
        {focusedCallout && (
          <div className="pointer-events-none absolute inset-x-2 bottom-2 z-10 flex justify-center sm:inset-x-4 sm:bottom-3.5">
            <div className="max-w-md rounded-lg border border-white/15 bg-[#0A0C0F]/92 px-3 py-2 text-left shadow-xl backdrop-blur-md sm:px-3.5 sm:py-2.5">
              <div
                className="text-[10px] font-semibold sm:text-[11px]"
                style={{ color: focusedCallout.accent }}
              >
                {focusedCallout.eyebrow}
              </div>
              <p className="font-hand mt-0.5 text-sm font-bold leading-snug text-[#EEF1F4] sm:text-lg">
                {focusedCallout.text}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GreasePencilOverlay;
