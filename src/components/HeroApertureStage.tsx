import React, { Suspense, lazy, useEffect, useState } from 'react';
import { HERO_SAMPLE_URL } from '../lib/samples';
import { useReducedMotion } from '../hooks/useReducedMotion';

const ApertureLens3D = lazy(() => import('./ApertureLens3D'));

function detectShouldUse3D(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.innerWidth < 768) return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;

  const nav = navigator as any;
  if (nav?.connection?.saveData) return false;
  if (typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 2) {
    return false;
  }

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    if (/SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

const StaticApertureFrame: React.FC = () => (
  <svg
    viewBox="0 0 400 400"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 h-full w-full"
  >
    <defs>
      <mask id="static-aperture-mask">
        <rect width="400" height="400" fill="white" />
        <circle cx="200" cy="200" r="142" fill="black" />
      </mask>
    </defs>
    <rect width="400" height="400" fill="#1C2126" mask="url(#static-aperture-mask)" />
    <circle cx="200" cy="200" r="143" fill="none" stroke="#3B434B" strokeWidth="4" />
    <circle cx="200" cy="200" r="168" fill="none" stroke="#2D343B" strokeWidth="1.5" strokeDasharray="4 6" />
    <circle cx="200" cy="40" r="4.5" fill="#D7262E" />
    {/* Subtle open aperture leaf arcs around rim */}
    {Array.from({ length: 9 }).map((_, idx) => {
      const deg = idx * 40;
      return (
        <path
          key={idx}
          d="M 200 58 Q 252 62 288 94"
          fill="none"
          stroke="#49535D"
          strokeWidth="1.25"
          transform={`rotate(${deg} 200 200)`}
        />
      );
    })}
  </svg>
);

export const HeroApertureStage: React.FC = () => {
  const reducedMotion = useReducedMotion();
  const [use3D, setUse3D] = useState<boolean>(false);
  const [marksVisible, setMarksVisible] = useState<boolean>(false);

  useEffect(() => {
    const can3D = detectShouldUse3D();
    setUse3D(can3D);
    if (!can3D || reducedMotion) {
      setMarksVisible(true);
    }
  }, [reducedMotion]);

  return (
    <div className="relative mx-auto w-full max-w-[460px] aspect-square overflow-hidden rounded-full border border-[#8E98A1]/50 bg-[#1C2126] shadow-[0_18px_48px_-24px_rgba(28,33,38,0.45)]">
      {/* Revealed photograph sitting inside the lens mount */}
      <img
        src={HERO_SAMPLE_URL}
        alt="Portrait of a woman standing dead-center on a sunlit stone terrace, marked with red grease-pencil coaching lines"
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover"
      />

      {/* Red grease-pencil marks that draw themselves once the aperture opens */}
      <svg
        viewBox="0 0 400 400"
        aria-label="Red grease-pencil note reading: move her off-center"
        className={`pointer-events-none absolute inset-0 z-10 h-full w-full transition-opacity duration-300 ${
          marksVisible ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Subtle rule-of-thirds right vertical guide */}
        <line
          x1="258"
          y1="78"
          x2="258"
          y2="322"
          stroke="#D7262E"
          strokeOpacity="0.45"
          strokeWidth="1.2"
          strokeDasharray="5 5"
        />

        {/* Hand-drawn red grease-pencil circle around centered subject */}
        <path
          d="M 162 104 C 194 94, 224 118, 226 174 C 228 232, 214 274, 178 276 C 142 278, 128 236, 132 178 C 136 126, 154 102, 184 105"
          fill="none"
          stroke="#D7262E"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ ['--stroke-len' as string]: 560 }}
          className={marksVisible && !reducedMotion ? 'animate-grease-draw' : ''}
        />

        {/* Curved grease-pencil arrow showing shift to the right third */}
        <path
          d="M 226 176 Q 245 162 256 175"
          fill="none"
          stroke="#D7262E"
          strokeWidth="3"
          strokeLinecap="round"
          style={{
            ['--stroke-len' as string]: 90,
            animationDelay: '0.35s',
          }}
          className={marksVisible && !reducedMotion ? 'animate-grease-draw' : ''}
        />
        <path
          d="M 248 164 L 258 176 L 244 181"
          fill="none"
          stroke="#D7262E"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            ['--stroke-len' as string]: 45,
            animationDelay: '0.52s',
          }}
          className={marksVisible && !reducedMotion ? 'animate-grease-draw' : ''}
        />

        {/* Corner crop marks */}
        <path
          d="M 102 122 L 102 104 L 120 104 M 298 278 L 298 296 L 280 296"
          fill="none"
          stroke="#D7262E"
          strokeWidth="2.4"
          strokeLinecap="round"
          style={{
            ['--stroke-len' as string]: 95,
            animationDelay: '0.45s',
          }}
          className={marksVisible && !reducedMotion ? 'animate-grease-draw' : ''}
        />

        {/* Hand-written Kalam grease-pencil note with subtle contrast halo */}
        <g
          style={{
            opacity: marksVisible ? 1 : 0,
            transition: reducedMotion ? 'none' : 'opacity 0.45s ease 0.55s',
          }}
        >
          <rect
            x="212"
            y="206"
            width="126"
            height="46"
            rx="4"
            fill="#1C2126"
            fillOpacity="0.72"
          />
          <text
            x="220"
            y="226"
            fill="#F5F8FA"
            className="font-hand"
            fontSize="16"
            fontWeight="700"
          >
            move her
          </text>
          <text
            x="220"
            y="244"
            fill="#F5F8FA"
            className="font-hand"
            fontSize="16"
            fontWeight="700"
          >
            off-center
          </text>
        </g>
      </svg>

      {/* 3D React Three Fiber Aperture Lens OR Static SVG Aperture fallback */}
      <div className="pointer-events-none absolute inset-0 z-20">
        {use3D ? (
          <Suspense fallback={<StaticApertureFrame />}>
            <ApertureLens3D onOpened={() => setMarksVisible(true)} />
          </Suspense>
        ) : (
          <StaticApertureFrame />
        )}
      </div>
    </div>
  );
};

export default HeroApertureStage;
