import React, { useEffect, useState } from 'react';
import { Clock, SlidersHorizontal, Sun } from 'lucide-react';
import { FIXED_PORTRAIT_URL, HERO_SAMPLE_URL, SAMPLE_PHOTOS } from '../lib/samples';
import { GlareHover } from './reactbits/GlareHover';
import { useReducedMotion } from '../hooks/useReducedMotion';

const LIVE_TIPS = [
  { text: 'turn 30° toward the window', x: 54, y: 26, arrowFrom: [22, 24], arrowTo: [47, 31] },
  { text: 'lower phone to chest height', x: 52, y: 74, arrowFrom: [52, 56], arrowTo: [52, 68] },
  { text: 'give eyes room on the right', x: 64, y: 38, arrowFrom: [44, 42], arrowTo: [61, 42] },
  { text: 'hold steady — light is even', x: 50, y: 20, arrowFrom: [32, 22], arrowTo: [44, 22] },
];

export const LiveCoachDemo: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      setTipIndex((prev) => (prev + 1) % LIVE_TIPS.length);
    }, 3000);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const tip = LIVE_TIPS[tipIndex];

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-white/12 bg-[#0A0D10]">
      <img
        src={HERO_SAMPLE_URL}
        alt="Live camera viewfinder preview"
        className="h-full w-full object-cover opacity-80"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0E1114]/75 via-transparent to-[#0E1114]/45" />

      {/* Crisp viewfinder grid & corner brackets */}
      <svg
        viewBox="0 0 100 62.5"
        className="pointer-events-none absolute inset-0 h-full w-full"
        aria-hidden="true"
      >
        <line x1="33.3" y1="0" x2="33.3" y2="62.5" stroke="rgba(238,241,244,0.16)" strokeWidth="0.25" />
        <line x1="66.6" y1="0" x2="66.6" y2="62.5" stroke="rgba(238,241,244,0.16)" strokeWidth="0.25" />
        <line x1="0" y1="20.8" x2="100" y2="20.8" stroke="rgba(238,241,244,0.16)" strokeWidth="0.25" />
        <line x1="0" y1="41.6" x2="100" y2="41.6" stroke="rgba(238,241,244,0.16)" strokeWidth="0.25" />

        {/* Viewfinder corner L-brackets */}
        <path d="M5 10 V5 H10 M90 5 H95 V10 M5 52.5 V57.5 H10 M90 57.5 H95 V52.5" fill="none" stroke="rgba(255,217,160,0.6)" strokeWidth="0.55" />

        {/* Live grease-pencil coaching stroke */}
        <g key={tipIndex}>
          <line
            x1={tip.arrowFrom[0]}
            y1={tip.arrowFrom[1] * 0.625}
            x2={tip.arrowTo[0]}
            y2={tip.arrowTo[1] * 0.625}
            stroke="#E5383B"
            strokeWidth="0.9"
            strokeLinecap="round"
            className="animate-grease-draw"
            style={{ '--stroke-len': 80 } as React.CSSProperties}
          />
          <circle cx={tip.arrowTo[0]} cy={tip.arrowTo[1] * 0.625} r="1.4" fill="#E5383B" />
        </g>
      </svg>

      {/* Handwritten grease-pencil cue bar */}
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-3 rounded-md border border-white/12 bg-[#0E1114]/88 px-3.5 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 shrink-0 rounded-full bg-[#E5383B]" aria-hidden="true" />
          <span key={tipIndex} className="font-hand text-base text-[#FFD9A0] sm:text-lg">
            {tip.text}
          </span>
        </div>
        <span className="shrink-0 font-mono text-[11px] text-[#96A0AA]">
          1/125 · f/2.0
        </span>
      </div>
    </div>
  );
};

// 24-bin luminance curves: dark shadow-clipped -> balanced midtone curve
const DARK_BINS = [86, 94, 88, 76, 62, 48, 34, 24, 18, 14, 11, 9, 8, 7, 6, 6, 5, 5, 4, 4, 3, 3, 2, 2];
const BALANCED_BINS = [10, 16, 24, 34, 46, 58, 68, 76, 82, 86, 84, 79, 73, 66, 58, 49, 41, 33, 26, 20, 15, 11, 8, 6];

export const LightMeterDemo: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [balanced, setBalanced] = useState(true);

  useEffect(() => {
    if (reducedMotion) {
      setBalanced(true);
      return;
    }
    const id = window.setInterval(() => {
      setBalanced((prev) => !prev);
    }, 2600);
    return () => window.clearInterval(id);
  }, [reducedMotion]);

  const bins = balanced ? BALANCED_BINS : DARK_BINS;

  return (
    <div className="rounded-lg border border-white/12 bg-[#0A0D10] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-[#EEF1F4]">
          <Sun className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
          <span className="font-medium">
            {balanced ? 'Balanced exposure' : 'Shadow-crushed face'}
          </span>
        </div>
        <span
          className={`font-mono text-xs font-semibold ${
            balanced ? 'text-[#FFD9A0]' : 'text-[#E5383B]'
          }`}
        >
          {balanced ? '0.0 EV' : '-1.8 EV'}
        </span>
      </div>

      {/* Animated 24-bar luminance histogram */}
      <div className="flex h-36 items-end gap-[3px] border-b border-white/15 pb-1">
        {bins.map((val, idx) => {
          const isShadowZone = idx < 6;
          const isHighlightZone = idx > 18;
          const barColor = !balanced && isShadowZone
            ? '#E5383B'
            : balanced && !isShadowZone && !isHighlightZone
              ? '#FFD9A0'
              : 'rgba(238, 241, 244, 0.42)';
          return (
            <div
              key={idx}
              style={{
                height: `${val}%`,
                backgroundColor: barColor,
                transition: reducedMotion ? 'none' : 'height 950ms cubic-bezier(0.22, 1, 0.36, 1), background-color 650ms ease',
              }}
              className="flex-1 rounded-t-[2px]"
            />
          );
        })}
      </div>

      {/* Exposure meter scale */}
      <div className="relative mt-3 flex items-center justify-between font-mono text-[11px] text-[#96A0AA]">
        <span>-2</span>
        <span>-1</span>
        <span className="text-[#EEF1F4]">0</span>
        <span>+1</span>
        <span>+2</span>
        <div
          style={{
            left: balanced ? '50%' : '18%',
            transition: reducedMotion ? 'none' : 'left 950ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="absolute -top-2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 bg-[#E5383B]"
          aria-hidden="true"
        />
      </div>

      <p className="font-hand mt-3 text-base text-[#FFD9A0]">
        {balanced
          ? 'midtones lifted — skin detail is clean'
          : 'too dark on the left — turn 45° to window light'}
      </p>
    </div>
  );
};

interface PoseIdea {
  name: string;
  cue: string;
  svg: React.ReactNode;
}

const POSE_IDEAS: PoseIdea[] = [
  {
    name: 'Open shoulder turn',
    cue: 'Feet 45° away, chin back toward lens',
    svg: (
      <svg viewBox="0 0 80 110" className="h-28 w-20" aria-hidden="true">
        <circle cx="42" cy="20" r="8.5" fill="none" stroke="#EEF1F4" strokeWidth="2.2" />
        <path d="M42 29 L40 62" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M27 38 L41 34 L55 43" fill="none" stroke="#FFD9A0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M27 38 L24 58" stroke="#EEF1F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M55 43 L48 61" stroke="#EEF1F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M40 62 L32 96 M40 62 L49 95" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M22 31 Q40 25 58 36" fill="none" stroke="#E5383B" strokeWidth="1.5" strokeDasharray="3 3" />
      </svg>
    ),
  },
  {
    name: 'Window lean',
    cue: 'One shoulder against frame, weight on back foot',
    svg: (
      <svg viewBox="0 0 80 110" className="h-28 w-20" aria-hidden="true">
        <line x1="16" y1="8" x2="16" y2="102" stroke="rgba(255,217,160,0.45)" strokeWidth="2" />
        <circle cx="33" cy="22" r="8.5" fill="none" stroke="#EEF1F4" strokeWidth="2.2" />
        <path d="M31 31 L27 63" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M18 39 L30 37 L46 47" fill="none" stroke="#FFD9A0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M46 47 L39 63" stroke="#EEF1F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M27 63 L26 96 M27 63 L43 94" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="18" cy="39" r="3" fill="none" stroke="#E5383B" strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    name: 'Walk-past glance',
    cue: 'Small half-step forward, pause and look over shoulder',
    svg: (
      <svg viewBox="0 0 80 110" className="h-28 w-20" aria-hidden="true">
        <circle cx="44" cy="20" r="8.5" fill="none" stroke="#EEF1F4" strokeWidth="2.2" />
        <path d="M42 29 L38 61" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M26 42 L40 36 L55 46" fill="none" stroke="#FFD9A0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M26 42 L20 58" stroke="#EEF1F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M55 46 L61 62" stroke="#EEF1F4" strokeWidth="2" strokeLinecap="round" />
        <path d="M38 61 L25 94 M38 61 L55 96" stroke="#EEF1F4" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M51 16 L58 14 L55 21" fill="none" stroke="#E5383B" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    ),
  },
];

export const PoseIdeasDemo: React.FC = () => {
  const [selected, setSelected] = useState(0);

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {POSE_IDEAS.map((pose, idx) => {
        const active = idx === selected;
        return (
          <button
            key={pose.name}
            type="button"
            onClick={() => setSelected(idx)}
            className={`flex flex-col items-center rounded-lg border p-4 text-center transition-colors ${
              active
                ? 'border-[#E5383B] bg-[#161B21]'
                : 'border-white/10 bg-[#0A0D10] hover:border-white/25'
            }`}
          >
            {pose.svg}
            <span className="font-display mt-2 text-sm font-semibold text-[#EEF1F4]">
              {pose.name}
            </span>
            <span className="mt-1 text-xs leading-snug text-[#96A0AA]">{pose.cue}</span>
          </button>
        );
      })}
    </div>
  );
};

export const RetakeCompareDemo: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [wipe, setWipe] = useState(50);

  useEffect(() => {
    if (reducedMotion) {
      setWipe(50);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      const pct = 50 + Math.sin(t * 1.05) * 38;
      setWipe(pct);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reducedMotion]);

  return (
    <div className="relative aspect-[16/10] w-full overflow-hidden rounded-lg border border-white/12 bg-[#0A0D10]">
      {/* Fixed after portrait underneath */}
      <img
        src={FIXED_PORTRAIT_URL}
        alt="Retaken portrait with balanced side light"
        className="h-full w-full object-cover object-top"
      />
      {/* Original backlit portrait clipped by animated wipe */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: `inset(0 ${(100 - wipe).toFixed(2)}% 0 0)` }}
      >
        <img
          src={SAMPLE_PHOTOS[0].url}
          alt="Original backlit portrait before adjustment"
          className="h-full w-full object-cover object-top"
        />
      </div>

      {/* Crisp hairline wipe bar */}
      <div
        style={{ left: `${wipe.toFixed(2)}%` }}
        className="pointer-events-none absolute inset-y-0 w-[2px] -translate-x-1/2 bg-[#EEF1F4]"
        aria-hidden="true"
      >
        <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-[#0E1114]/90 text-[#EEF1F4]">
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </div>
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#0E1114]/82 px-2.5 py-1 text-xs font-medium text-[#EEF1F4]">
        First shot
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#E5383B] px-2.5 py-1 text-xs font-medium text-white">
        Retake
      </span>
    </div>
  );
};

interface PracticeCardDemoProps {
  onTryPractice?: () => void;
}

export const PracticeCardDemo: React.FC<PracticeCardDemoProps> = ({ onTryPractice }) => {
  return (
    <GlareHover
      glareColor="#FFD9A0"
      glareOpacity={0.22}
      className="rounded-lg border border-white/14 bg-[#0A0D10]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 text-xs text-[#96A0AA]">
          <span className="inline-flex items-center gap-1.5 text-[#FFD9A0]">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            5-minute drill
          </span>
          <span>Window side light</span>
        </div>

        <h4 className="font-display mt-3 text-xl font-bold text-[#EEF1F4]">
          Shoot one subject from three angles around a single window
        </h4>

        <ol className="mt-4 space-y-2 text-sm text-[#C3CCD5]">
          <li className="flex gap-2.5">
            <span className="font-mono text-xs text-[#E5383B]">01</span>
            <span>Place your subject 1 meter from the glass, facing 45° toward the light.</span>
          </li>
          <li className="flex gap-2.5">
            <span className="font-mono text-xs text-[#E5383B]">02</span>
            <span>Step slightly into the shadow side so one cheek carries soft falloff.</span>
          </li>
          <li className="flex gap-2.5">
            <span className="font-mono text-xs text-[#E5383B]">03</span>
            <span>Take two frames and compare catchlights in the eyes.</span>
          </li>
        </ol>

        {onTryPractice && (
          <button
            type="button"
            onClick={onTryPractice}
            className="mt-5 inline-flex min-h-[44px] items-center rounded-md border border-white/20 px-4 py-2 text-sm font-medium text-[#EEF1F4] transition-colors hover:border-[#FFD9A0] hover:text-[#FFD9A0]"
          >
            Start this drill
          </button>
        )}
      </div>
    </GlareHover>
  );
};
