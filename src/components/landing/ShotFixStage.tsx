import React, { useRef } from 'react';
import { ArrowRight, Camera, SlidersHorizontal } from 'lucide-react';
import { FIXED_PORTRAIT_URL, SAMPLE_PHOTOS } from '../../lib/samples';

export interface FixStageCopy {
  id: 'light' | 'framing' | 'horizon' | 'camera' | 'fixed';
  label: string;
  heading: string;
  body: string;
  note: string;
  metricLabel: string;
  metricBefore: string;
  metricAfter: string;
  accent: string;
}

export const FIX_STAGES: FixStageCopy[] = [
  {
    id: 'light',
    label: 'Light',
    heading: 'Spot the backlight first',
    body: 'The bright doorway sits directly behind her, forcing the phone meter to underexpose her face by nearly two stops.',
    note: 'light is behind her',
    metricLabel: 'Face exposure',
    metricBefore: '-1.8 EV',
    metricAfter: 'Balanced',
    accent: '#FFD9A0',
  },
  {
    id: 'framing',
    label: 'Framing',
    heading: 'Shift off dead center',
    body: 'Placing her on the right third opens breathing room in front of her shoulders and cleans up the doorway edge.',
    note: 'move her to the right third',
    metricLabel: 'Subject axis',
    metricBefore: 'Centered',
    metricAfter: 'Right third',
    accent: '#E5383B',
  },
  {
    id: 'horizon',
    label: 'Horizon',
    heading: 'Catch the subtle tilt',
    body: 'The café counter and doorframe slant three degrees right. Leveling locks the background architecture straight.',
    note: 'level this, 3° off',
    metricLabel: 'Frame tilt',
    metricBefore: '+3.0°',
    metricAfter: '0.0° level',
    accent: '#EEF1F4',
  },
  {
    id: 'camera',
    label: 'Camera',
    heading: 'Step into the light',
    body: 'Two steps left puts window light at 45° across her cheek. Dropping to chest height removes downward phone distortion.',
    note: 'step left, lower to chest height',
    metricLabel: 'Camera move',
    metricBefore: 'Eye level',
    metricAfter: 'Chest height',
    accent: '#E5383B',
  },
  {
    id: 'fixed',
    label: 'Fixed',
    heading: 'Same room, one minute later',
    body: 'Level frame, soft 45° side light, clean eye catchlights. Drag the divider on the photo to compare before and after.',
    note: 'balanced side light',
    metricLabel: 'Technique score',
    metricBefore: '5.4 / 10',
    metricAfter: '9.1 / 10',
    accent: '#FFD9A0',
  },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export interface ShotFixMarksProps {
  activeStageIndex: number;
  lightStroke: number;
  frameStroke: number;
  horizonStroke: number;
  cameraStroke: number;
  marksFade: number;
}

export const ShotFixMarksSvg: React.FC<ShotFixMarksProps> = ({
  activeStageIndex,
  lightStroke,
  frameStroke,
  horizonStroke,
  cameraStroke,
  marksFade,
}) => (
  <svg
    viewBox="0 0 100 133"
    className="pointer-events-none absolute inset-0 h-full w-full"
    style={{ opacity: marksFade }}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="fix-backlight-glow" cx="50%" cy="14%" r="42%">
        <stop offset="0%" stopColor="#FFD9A0" stopOpacity="0.48" />
        <stop offset="60%" stopColor="#FFD9A0" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#FFD9A0" stopOpacity="0" />
      </radialGradient>
    </defs>

    <g stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="0.35" fill="none">
      <path d="M 4 10 L 4 4 L 10 4" />
      <path d="M 90 4 L 96 4 L 96 10" />
      <path d="M 4 123 L 4 129 L 10 129" />
      <path d="M 90 129 L 96 129 L 96 123" />
    </g>

    {lightStroke > 0.01 && (
      <g opacity={activeStageIndex === 0 ? 1 : 0.28}>
        <rect x="0" y="0" width="100" height="70" fill="url(#fix-backlight-glow)" opacity={lightStroke} />
        <circle
          cx="52"
          cy="14"
          r="4.2"
          fill="#0A0C0F"
          fillOpacity="0.35"
          stroke="#FFD9A0"
          strokeWidth="0.9"
          strokeDasharray="2.2 1.4"
          opacity={lightStroke}
        />
        <circle cx="52" cy="14" r="1.4" fill="#FFD9A0" opacity={lightStroke} />
        <path
          d="M 52 19 C 56 26, 55 31, 51 37"
          fill="none"
          stroke="#0A0C0F"
          strokeOpacity="0.5"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeDasharray="24"
          strokeDashoffset={24 * (1 - lightStroke)}
        />
        <path
          d="M 52 19 C 56 26, 55 31, 51 37"
          fill="none"
          stroke="#FFD9A0"
          strokeWidth="1.15"
          strokeLinecap="round"
          strokeDasharray="24"
          strokeDashoffset={24 * (1 - lightStroke)}
        />
        {lightStroke > 0.72 && (
          <path
            d="M 48.2 33.6 L 50.8 37.6 L 54.4 34.6"
            fill="none"
            stroke="#FFD9A0"
            strokeWidth="1.15"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
    )}

    {frameStroke > 0.01 && (
      <g opacity={activeStageIndex === 1 ? 1 : 0.25}>
        <g stroke="#FFD9A0" strokeOpacity="0.4" strokeWidth="0.32" strokeDasharray="1.8 2">
          <line x1="33.3" y1="0" x2="33.3" y2="133" />
          <line x1="66.7" y1="0" x2="66.7" y2="133" />
          <line x1="0" y1="44.3" x2="100" y2="44.3" />
          <line x1="0" y1="88.6" x2="100" y2="88.6" />
        </g>
        <ellipse
          cx="47"
          cy="55"
          rx="16"
          ry="20"
          fill="none"
          stroke="#0A0C0F"
          strokeOpacity="0.42"
          strokeWidth="2.1"
          strokeDasharray="116"
          strokeDashoffset={116 * (1 - frameStroke)}
        />
        <ellipse
          cx="47"
          cy="55"
          rx="16"
          ry="20"
          fill="none"
          stroke="#E5383B"
          strokeWidth="1.2"
          strokeLinecap="round"
          strokeDasharray="116"
          strokeDashoffset={116 * (1 - frameStroke)}
        />
        <path
          d="M 55 52 Q 61 45 66.7 45"
          fill="none"
          stroke="#E5383B"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="24"
          strokeDashoffset={24 * (1 - clamp01((frameStroke - 0.35) / 0.65))}
        />
        {frameStroke > 0.82 && (
          <circle cx="66.7" cy="44.3" r="2.4" fill="#E5383B" stroke="#FFFFFF" strokeWidth="0.7" />
        )}
      </g>
    )}

    {horizonStroke > 0.01 && (
      <g opacity={activeStageIndex === 2 ? 1 : 0.25}>
        <line
          x1="8"
          y1="78"
          x2="92"
          y2="78"
          stroke="#FFFFFF"
          strokeOpacity="0.85"
          strokeWidth="0.65"
          strokeDasharray="2.5 2"
        />
        <line
          x1="8"
          y1="80.8"
          x2="92"
          y2="75.2"
          stroke="#E5383B"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeDasharray="90"
          strokeDashoffset={90 * (1 - horizonStroke)}
        />
        <circle cx="50" cy="78" r="1.6" fill="#FFFFFF" stroke="#0A0C0F" strokeWidth="0.6" />
      </g>
    )}

    {cameraStroke > 0.01 && (
      <g opacity={activeStageIndex === 3 ? 1 : 0.25}>
        <path
          d="M 54 96 L 26 96 L 26 108"
          fill="none"
          stroke="#0A0C0F"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="44"
          strokeDashoffset={44 * (1 - cameraStroke)}
        />
        <path
          d="M 54 96 L 26 96 L 26 108"
          fill="none"
          stroke="#E5383B"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="44"
          strokeDashoffset={44 * (1 - cameraStroke)}
        />
        {cameraStroke > 0.78 && (
          <path
            d="M 22.8 104.5 L 26 108.5 L 29.2 104.5"
            fill="none"
            stroke="#E5383B"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </g>
    )}
  </svg>
);

export interface ShotFixStageProps {
  activeStageIndex: number;
  compareSlider: number;
  onChangeCompareSlider: (value: number) => void;
  onSelectStage: (index: number) => void;
  onOpenCamera: () => void;
  lightStroke: number;
  frameStroke: number;
  horizonStroke: number;
  cameraStroke: number;
  transformT: number;
  marksFade: number;
  showInteractiveCompare: boolean;
}

export const MobileShotFixSection: React.FC<ShotFixStageProps> = ({
  activeStageIndex,
  compareSlider,
  onChangeCompareSlider,
  onSelectStage,
  onOpenCamera,
  lightStroke,
  frameStroke,
  horizonStroke,
  cameraStroke,
  marksFade,
  showInteractiveCompare,
}) => {
  const compareBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const activeStage = FIX_STAGES[activeStageIndex] || FIX_STAGES[0];

  const updateFromClientX = (clientX: number) => {
    const box = compareBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    onChangeCompareSlider(clamp01((clientX - rect.left) / rect.width) * 100);
  };

  return (
    <section className="relative z-10 border-t border-white/10 bg-[#0B0E12] px-4 py-10 sm:px-6 sm:py-14">
      <div className="mx-auto max-w-xl">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-3xl">
              Watch a shot get fixed
            </h2>
            <p className="mt-1 text-sm text-[#A8B2BC]">
              Tap any step to see four concrete moves rescue a backlit frame.
            </p>
          </div>
          <span className="shrink-0 font-mono text-xs tabular-nums text-[#FFD9A0]">
            0{activeStageIndex + 1}/0{FIX_STAGES.length}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Coaching breakdown steps"
          className="no-scrollbar mb-4 flex gap-2 overflow-x-auto pb-1"
        >
          {FIX_STAGES.map((stage, idx) => {
            const isActive = idx === activeStageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectStage(idx)}
                className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-[#C92428] bg-[#C92428] text-white'
                    : 'border-white/12 bg-[#14181D] text-[#B8C2CC] hover:border-white/25 hover:text-[#EEF1F4]'
                }`}
              >
                <span className="font-mono text-[10px] opacity-80">0{idx + 1}</span>
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-white/12 bg-[#11151B] p-3 shadow-xl">
          <div className="mb-2 flex items-center justify-between gap-2 text-[11px] font-medium tabular-nums text-[#96A0AA]">
            <span className="flex items-center gap-1.5 text-[#EEF1F4]">
              <span className="font-mono text-[#FFD9A0]">
                {showInteractiveCompare ? '01A ↔ 01B' : '01A'}
              </span>
              <span className="text-white/25">·</span>
              <span>50mm f/1.4</span>
            </span>
            <span className="font-mono text-[#B8C2CC]">
              {activeStage.metricLabel}:{' '}
              <span style={{ color: activeStage.accent }}>
                {showInteractiveCompare ? activeStage.metricAfter : activeStage.metricBefore}
              </span>
            </span>
          </div>

          <div
            ref={compareBoxRef}
            onPointerDown={(e) => {
              if (!showInteractiveCompare) return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current || !showInteractiveCompare) return;
              updateFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className={`relative mx-auto aspect-[3/4] max-h-[380px] w-full max-w-[300px] overflow-hidden rounded-xl bg-[#080A0D] ring-1 ring-white/10 ${
              showInteractiveCompare ? 'cursor-ew-resize touch-none select-none' : ''
            }`}
          >
            <img
              src={SAMPLE_PHOTOS[0].url}
              alt="Backlit doorway portrait before coaching"
              draggable={false}
              className="absolute inset-0 h-full w-full object-cover object-top"
            />

            {showInteractiveCompare && (
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 0 0 ${compareSlider.toFixed(2)}%)` }}
              >
                <img
                  src={FIXED_PORTRAIT_URL}
                  alt="Fixed side-lit portrait after following AAKSHA marks"
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              </div>
            )}

            {marksFade > 0.01 && (
              <ShotFixMarksSvg
                activeStageIndex={activeStageIndex}
                lightStroke={lightStroke}
                frameStroke={frameStroke}
                horizonStroke={horizonStroke}
                cameraStroke={cameraStroke}
                marksFade={marksFade}
              />
            )}

            {showInteractiveCompare && (
              <>
                <div
                  style={{ left: `${compareSlider.toFixed(2)}%` }}
                  className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#EEF1F4] shadow-[0_0_14px_rgba(0,0,0,0.9)]"
                  aria-hidden="true"
                >
                  <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-[#0E1114]/92 text-[#EEF1F4] shadow-lg">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                </div>
                <span className="pointer-events-none absolute left-2.5 top-2.5 rounded bg-[#0E1114]/88 px-2 py-0.5 text-[10px] font-semibold text-[#EEF1F4]">
                  Before
                </span>
                <span className="pointer-events-none absolute right-2.5 top-2.5 rounded bg-[#C92428] px-2 py-0.5 text-[10px] font-semibold text-white">
                  After
                </span>
              </>
            )}
          </div>

          {showInteractiveCompare && (
            <div className="mt-3 flex items-center gap-3 px-1">
              <span className="text-[11px] font-medium text-[#96A0AA]">Before</span>
              <input
                type="range"
                min={5}
                max={95}
                value={Math.round(compareSlider)}
                onChange={(e) => onChangeCompareSlider(Number(e.target.value))}
                aria-label="Compare before and after portrait"
                className="h-2 flex-1 cursor-pointer accent-[#E5383B]"
              />
              <span className="text-[11px] font-medium text-[#FFD9A0]">After</span>
            </div>
          )}

          <div className="mt-3 rounded-xl border border-white/10 bg-[#0B0E12] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#A8B2BC]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: activeStage.accent }}
                  aria-hidden="true"
                />
                <span>
                  0{activeStageIndex + 1} · {activeStage.label}
                </span>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-[#96A0AA]">
                {activeStage.metricBefore}
                <span className="mx-1 text-[#FF6B6E]">→</span>
                <span className="font-semibold text-[#FFD9A0]">{activeStage.metricAfter}</span>
              </span>
            </div>

            <p className="font-hand mt-1.5 text-xl font-bold leading-snug text-[#FFD9A0]">
              “{activeStage.note}”
            </p>
            <h3 className="font-display mt-2 text-base font-bold text-[#EEF1F4]">
              {activeStage.heading}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#B8C2CC]">{activeStage.body}</p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSelectStage(Math.max(0, activeStageIndex - 1))}
                disabled={activeStageIndex === 0}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#161B21] px-3 text-xs font-medium text-[#EEF1F4] disabled:opacity-40"
              >
                Prev
              </button>
              <button
                type="button"
                onClick={() => onSelectStage(Math.min(FIX_STAGES.length - 1, activeStageIndex + 1))}
                disabled={activeStageIndex === FIX_STAGES.length - 1}
                className="min-h-[40px] rounded-lg border border-white/12 bg-[#161B21] px-3 text-xs font-medium text-[#EEF1F4] disabled:opacity-40"
              >
                Next
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenCamera}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#C92428] px-3.5 text-xs font-semibold text-white transition-colors hover:bg-[#AE1E22]"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Try on your shot</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export const DesktopShotFixContent: React.FC<ShotFixStageProps> = ({
  activeStageIndex,
  compareSlider,
  onChangeCompareSlider,
  onSelectStage,
  onOpenCamera,
  lightStroke,
  frameStroke,
  horizonStroke,
  cameraStroke,
  transformT,
  marksFade,
  showInteractiveCompare,
}) => {
  const compareBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const activeStage = FIX_STAGES[activeStageIndex] || FIX_STAGES[0];

  const updateFromClientX = (clientX: number) => {
    const box = compareBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    onChangeCompareSlider(clamp01((clientX - rect.left) / rect.width) * 100);
  };

  return (
    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
      <div className="lg:col-span-6">
        <div className="mx-auto max-w-[440px] rounded-2xl border border-white/12 bg-[#0E1217]/95 p-3 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.95)] sm:p-4">
          <div className="mb-2.5 flex items-center justify-between text-[11px] font-medium tabular-nums text-[#8E98A1]">
            <span className="flex items-center gap-2 text-[#EEF1F4]">
              <span className="font-mono text-[#FFD9A0]">
                {showInteractiveCompare ? '01A ↔ 01B' : '01A'}
              </span>
              <span className="text-white/25">·</span>
              <span>50mm f/1.4</span>
            </span>
            <span className="font-mono text-[#B8C2CC]">
              {activeStage.metricLabel}:{' '}
              <span style={{ color: activeStage.accent }}>
                {showInteractiveCompare ? activeStage.metricAfter : activeStage.metricBefore}
              </span>
            </span>
          </div>

          <div
            ref={compareBoxRef}
            onPointerDown={(e) => {
              if (!showInteractiveCompare) return;
              draggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              updateFromClientX(e.clientX);
            }}
            onPointerMove={(e) => {
              if (!draggingRef.current || !showInteractiveCompare) return;
              updateFromClientX(e.clientX);
            }}
            onPointerUp={() => {
              draggingRef.current = false;
            }}
            className={`relative aspect-[3/4] max-h-[58vh] w-full overflow-hidden rounded-lg bg-[#080A0D] ring-1 ring-white/10 ${
              showInteractiveCompare ? 'cursor-ew-resize select-none' : ''
            }`}
          >
            <div
              className="absolute inset-0 overflow-hidden"
              style={{
                transform: showInteractiveCompare
                  ? 'none'
                  : `rotate(${(transformT * 3).toFixed(2)}deg) scale(${(1 + transformT * 0.08).toFixed(3)}) translateX(${(transformT * 2.5).toFixed(2)}%)`,
                transformOrigin: 'center center',
              }}
            >
              <img
                src={SAMPLE_PHOTOS[0].url}
                alt="Backlit doorway portrait before coaching"
                draggable={false}
                className="h-full w-full object-cover object-top"
              />
            </div>

            <div
              className="absolute inset-0 overflow-hidden"
              style={{
                opacity: showInteractiveCompare ? 1 : transformT,
                clipPath: showInteractiveCompare
                  ? `inset(0 0 0 ${compareSlider.toFixed(2)}%)`
                  : 'none',
              }}
            >
              <img
                src={FIXED_PORTRAIT_URL}
                alt="Fixed side-lit portrait after following AAKSHA marks"
                draggable={false}
                className="h-full w-full object-cover object-top"
              />
            </div>

            {marksFade > 0.01 && (
              <ShotFixMarksSvg
                activeStageIndex={activeStageIndex}
                lightStroke={lightStroke}
                frameStroke={frameStroke}
                horizonStroke={horizonStroke}
                cameraStroke={cameraStroke}
                marksFade={marksFade}
              />
            )}

            {!showInteractiveCompare && (
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10">
                <div className="flex items-center justify-between gap-3 rounded-lg border border-white/15 bg-[#0A0D11]/90 px-3.5 py-2.5 shadow-xl">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#96A0AA]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: activeStage.accent }}
                        aria-hidden="true"
                      />
                      <span>
                        0{activeStageIndex + 1} · {activeStage.label}
                      </span>
                    </div>
                    <p className="font-hand mt-0.5 text-lg font-bold leading-snug text-[#EEF1F4]">
                      “{activeStage.note}”
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#FFD9A0]">
                    {activeStage.metricBefore}
                  </span>
                </div>
              </div>
            )}

            {showInteractiveCompare && (
              <>
                <div
                  style={{ left: `${compareSlider.toFixed(2)}%` }}
                  className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#EEF1F4] shadow-[0_0_16px_rgba(0,0,0,0.9)]"
                  aria-hidden="true"
                >
                  <div className="absolute left-1/2 top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-[#0E1114]/92 text-[#EEF1F4] shadow-lg">
                    <SlidersHorizontal className="h-4 w-4" />
                  </div>
                </div>
                <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#0E1114]/88 px-2.5 py-1 text-[11px] font-semibold text-[#EEF1F4]">
                  Before · Backlit
                </span>
                <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#C92428] px-2.5 py-1 text-[11px] font-semibold text-white">
                  After · Side-lit
                </span>
              </>
            )}
          </div>

          {showInteractiveCompare ? (
            <div className="mt-3 flex items-center gap-3 px-1">
              <span className="text-[11px] font-medium text-[#8E98A1]">Before</span>
              <input
                type="range"
                min={5}
                max={95}
                value={Math.round(compareSlider)}
                onChange={(e) => onChangeCompareSlider(Number(e.target.value))}
                aria-label="Compare before and after portrait"
                className="h-1.5 flex-1 cursor-pointer accent-[#E5383B]"
              />
              <span className="text-[11px] font-medium text-[#FFD9A0]">After</span>
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 px-1">
              {FIX_STAGES.map((stage, idx) => {
                const isDone = idx < activeStageIndex;
                const isCurrent = idx === activeStageIndex;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    onClick={() => onSelectStage(idx)}
                    aria-label={`Jump to step ${idx + 1}: ${stage.label}`}
                    className="group relative h-2 flex-1 py-0.5"
                  >
                    <span
                      className={`block h-[3px] w-full rounded-full transition-colors ${
                        isCurrent
                          ? 'bg-[#E5383B]'
                          : isDone
                            ? 'bg-[#FFD9A0]/60'
                            : 'bg-white/12 group-hover:bg-white/25'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-col justify-center lg:col-span-6">
        <div className="mb-5 flex items-baseline justify-between gap-4">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl lg:text-[42px]">
              Watch a shot get fixed
            </h2>
            <p className="mt-1.5 text-sm text-[#96A0AA]">
              Scroll or select any step to see how four concrete moves rescue a backlit frame.
            </p>
          </div>
          <span className="hidden shrink-0 font-mono text-xs tabular-nums text-[#FFD9A0] sm:inline">
            0{activeStageIndex + 1} / 0{FIX_STAGES.length}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Coaching breakdown steps"
          className="divide-y divide-white/10 border-y border-white/10"
        >
          {FIX_STAGES.map((stage, idx) => {
            const isActive = idx === activeStageIndex;
            const isPast = idx < activeStageIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelectStage(idx)}
                className={`group relative block w-full text-left transition-colors ${
                  isActive
                    ? 'bg-white/[0.045] px-4 py-4 sm:px-5 sm:py-5'
                    : 'px-4 py-3 hover:bg-white/[0.025] sm:px-5'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[2.5px] transition-opacity duration-200"
                  style={{ backgroundColor: stage.accent, opacity: isActive ? 1 : 0 }}
                />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-baseline gap-3">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isActive
                          ? 'font-semibold text-[#FFD9A0]'
                          : isPast
                            ? 'text-[#EEF1F4]/60'
                            : 'text-[#96A0AA]'
                      }`}
                    >
                      0{idx + 1}
                    </span>
                    <span
                      className={`font-display truncate transition-colors ${
                        isActive
                          ? 'text-lg font-bold text-[#EEF1F4] sm:text-xl'
                          : 'text-sm font-semibold text-[#96A0AA] group-hover:text-[#EEF1F4]'
                      }`}
                    >
                      {isActive ? stage.heading : `${stage.label} — ${stage.heading}`}
                    </span>
                  </div>

                  <span
                    className={`shrink-0 font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-[#EEF1F4]' : 'text-[#96A0AA]'
                    }`}
                  >
                    {isActive ? stage.label : stage.metricAfter}
                  </span>
                </div>

                {isActive && (
                  <div className="mt-2.5 pl-7">
                    <p className="text-sm leading-relaxed text-[#B8C2CC]">{stage.body}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3 text-xs">
                      <span className="font-hand text-base text-[#FFD9A0]">“{stage.note}”</span>
                      <span className="font-mono text-[11px] tabular-nums text-[#8E98A1]">
                        {stage.metricBefore}{' '}
                        <span className="mx-1 text-[#FF6B6E]">→</span>
                        <span className="font-semibold text-[#EEF1F4]">{stage.metricAfter}</span>
                      </span>
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onOpenCamera}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#C92428] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#AE1E22]"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try this on your own shot</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <span className="text-xs text-[#96A0AA]">Keep scrolling to step through all 5 fixes</span>
        </div>
      </div>
    </div>
  );
};
