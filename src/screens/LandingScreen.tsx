import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowDown, ArrowRight, Camera, Image as ImageIcon, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import {
  FIXED_PORTRAIT_URL,
  MODE_GALLERY_IMAGES,
  SAMPLE_PHOTOS,
  type SamplePhotoAsset,
} from '../lib/samples';
import type { ShootingMode } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';
import ApertureLens2DSvg from '../components/ApertureLens2DSvg';
import { LightRays } from '../components/reactbits/LightRays';
import { StarBorder } from '../components/reactbits/StarBorder';
import { TrueFocus } from '../components/reactbits/TrueFocus';
import { ScrollFloat } from '../components/reactbits/ScrollFloat';
import { ScrollReveal } from '../components/reactbits/ScrollReveal';
import { ScrollVelocity } from '../components/reactbits/ScrollVelocity';
import { ScrollStack, ScrollStackItem } from '../components/reactbits/ScrollStack';
import { FlexCarousel, type FlexCarouselItem } from '../components/reactbits/FlexCarousel';
import { TiltedCard, TiltedCardLayer } from '../components/reactbits/TiltedCard';
import { Crosshair } from '../components/reactbits/Crosshair';
import { Magnet } from '../components/reactbits/Magnet';
import { ClickSpark } from '../components/reactbits/ClickSpark';
import {
  LightMeterDemo,
  LiveCoachDemo,
  PoseIdeasDemo,
  PracticeCardDemo,
  RetakeCompareDemo,
} from '../components/LandingDemos';

gsap.registerPlugin(ScrollTrigger);

const ApertureLens3D = lazy(() => import('../components/ApertureLens3D'));

interface LandingScreenProps {
  setupCompleted: boolean;
  onOpenCamera: () => void;
  onSelectSample: (sample: SamplePhotoAsset) => void;
  onOpenSetup: () => void;
  onSelectModeForSetup: (mode: ShootingMode) => void;
  onOpenPractice: () => void;
}

interface FixStageCopy {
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

const FIX_STAGES: FixStageCopy[] = [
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

const GALLERY_MODES: { mode: ShootingMode; label: string; subtitle: string }[] = [
  { mode: 'Portrait', label: 'Portrait', subtitle: 'Window light & natural poses' },
  { mode: 'Group', label: 'Group', subtitle: 'Staggered heights & eye lines' },
  { mode: 'Selfie', label: 'Selfie', subtitle: 'Lens angle & soft catchlights' },
  { mode: 'Food', label: 'Food', subtitle: 'Side light & clutter checks' },
  { mode: 'Product', label: 'Product', subtitle: 'Clean edges & specular control' },
  { mode: 'Travel/Landscape', label: 'Travel', subtitle: 'Horizons & foreground depth' },
  { mode: 'Street', label: 'Street', subtitle: 'Leading lines & candid timing' },
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function detectHardwareWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return false;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/swiftshader|llvmpipe|software|mesa offscreen/i.test(renderer)) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  onOpenCamera,
  onSelectSample,
  onSelectModeForSetup,
  onOpenPractice,
}) => {
  const reducedMotion = useReducedMotion();

  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [canUse3D, setCanUse3D] = useState<boolean>(false);
  const [portalInView, setPortalInView] = useState<boolean>(true);
  // Unified timeline: 0.00..0.42 = lens opens & flies into Section 2; 0.42..1.00 = shot-fix sequence
  const [stageProgress, setStageProgress] = useState<number>(reducedMotion ? 1 : 0);
  const [compareSlider, setCompareSlider] = useState<number>(52);
  const [samplesOpen, setSamplesOpen] = useState<boolean>(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [activeModeIndex, setActiveModeIndex] = useState<number>(0);

  const portalSectionRef = useRef<HTMLElement | null>(null);
  const portalMaskRef = useRef<HTMLDivElement | null>(null);
  const portalContentRef = useRef<HTMLDivElement | null>(null);
  const lensLayerRef = useRef<HTMLDivElement | null>(null);
  const portalTriggerRef = useRef<ScrollTrigger | null>(null);
  const modesSectionRef = useRef<HTMLElement | null>(null);
  const modesScrollRef = useRef<number>(0);
  const lensScrollRef = useRef<number>(reducedMotion ? 1 : 0);
  const mouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const compareBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingSliderRef = useRef<boolean>(false);

  // Detect viewport size and hardware WebGL support
  useEffect(() => {
    const updateMedia = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      setCanUse3D(!mobile && !reducedMotion && detectHardwareWebGL());
    };
    updateMedia();
    window.addEventListener('resize', updateMedia);
    return () => window.removeEventListener('resize', updateMedia);
  }, [reducedMotion]);

  // Pause WebGL render loop whenever the portal stage is offscreen
  useEffect(() => {
    const el = portalSectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        setPortalInView(entries[0]?.isIntersecting ?? false);
      },
      { threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Track subtle mouse tilt inside the Hero lens stage
  useEffect(() => {
    if (reducedMotion || isMobile) return;
    const el = portalSectionRef.current;
    if (!el) return;

    const handleMove = (e: MouseEvent) => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      mouseRef.current.x = Math.max(-1, Math.min(1, nx));
      mouseRef.current.y = Math.max(-1, Math.min(1, ny));
    };

    const handleLeave = () => {
      mouseRef.current.x = 0;
      mouseRef.current.y = 0;
    };

    el.addEventListener('mousemove', handleMove, { passive: true });
    el.addEventListener('mouseleave', handleLeave);
    return () => {
      el.removeEventListener('mousemove', handleMove);
      el.removeEventListener('mouseleave', handleLeave);
    };
  }, [isMobile, reducedMotion]);

  // Lenis smooth scroll + ONE unified pinned ScrollTrigger for Lens Portal -> "Watch a shot get fixed"
  useEffect(() => {
    if (reducedMotion) {
      lensScrollRef.current = 0.58;
      setStageProgress(1);
      return;
    }

    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      touchMultiplier: 1.35,
    });

    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (portalSectionRef.current) {
        portalTriggerRef.current = ScrollTrigger.create({
          trigger: portalSectionRef.current,
          start: 'top top',
          end: '+=360%',
          pin: true,
          scrub: 0.35,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            // Lens consumes 0.00 -> 0.42 (0..0.56 opens blades, 0.56..1.00 pushes camera through)
            lensScrollRef.current = clamp01(p / 0.42);
            const q = Math.round(p * 240) / 240;
            setStageProgress((prev) => (prev === q ? prev : q));
          },
        });
      }

      if (modesSectionRef.current) {
        ScrollTrigger.create({
          trigger: modesSectionRef.current,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            modesScrollRef.current = self.progress;
          },
        });
      }
    });

    const refreshTimer = window.setTimeout(() => ScrollTrigger.refresh(), 260);

    return () => {
      window.clearTimeout(refreshTimer);
      portalTriggerRef.current = null;
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [reducedMotion]);

  const flexCarouselItems = useMemo<FlexCarouselItem[]>(
    () =>
      GALLERY_MODES.map((m) => ({
        id: m.mode,
        src: MODE_GALLERY_IMAGES[m.mode],
        alt: `${m.label} photography coaching mode`,
        title: m.label,
        subtitle: m.subtitle,
      })),
    []
  );

  const activeGalleryMode = GALLERY_MODES[activeModeIndex] || GALLERY_MODES[0];

  // --- Unified Lens Portal Math ---
  // Lens phase runs over stageProgress 0.00 -> 0.42
  const lensProgress = reducedMotion ? 1 : clamp01(stageProgress / 0.42);
  const openT = clamp01(lensProgress / 0.56);
  const easedOpen = 1 - Math.pow(1 - openT, 2.1);
  const pushT = clamp01((lensProgress - 0.56) / 0.44);
  const easedPush = pushT * pushT * (3 - 2 * pushT);

  // Sync fallback clip-path & transforms ONLY when 2D SVG or reducedMotion is active.
  // When 3D WebGL is active, ApertureLens3D's useFrame drives portalMaskRef / portalContentRef / lensLayerRef
  // directly every frame with exact perspective projection and zero lag!
  useEffect(() => {
    const maskEl = portalMaskRef.current;
    const contentEl = portalContentRef.current;
    const layerEl = lensLayerRef.current;
    if (!maskEl || !contentEl) return;

    if (reducedMotion || pushT >= 0.96) {
      maskEl.style.clipPath = 'none';
      maskEl.style.setProperty('-webkit-clip-path', 'none');
      contentEl.style.transform = 'scale(1)';
      if (layerEl) layerEl.style.opacity = '0';
      return;
    }

    if (!canUse3D) {
      const halfH = Math.max(1, window.innerHeight * 0.5);
      const bladeAngle = (1 - easedOpen) * 0.84;
      const rBladeWorld = Math.max(0, 1.54 - 2 * 1.88 * Math.sin(bladeAngle * 0.5));
      const zCam = 11.2 * Math.pow(0.115, easedPush);
      const tanHalfFov = Math.tan((38 * Math.PI) / 360);
      const rIrisPx = (rBladeWorld / (Math.max(0.12, zCam + 0.06) * tanHalfFov)) * halfH;
      const rBezelPx = (1.45 / (Math.max(0.12, zCam - 0.42) * tanHalfFov)) * halfH;
      const rPx = Math.min(rIrisPx, rBezelPx);
      const maxDiag = Math.hypot(window.innerWidth * 0.5, halfH) + 12;
      if (rPx >= maxDiag) {
        maskEl.style.clipPath = 'none';
        maskEl.style.setProperty('-webkit-clip-path', 'none');
      } else {
        const clip = `circle(${Math.max(0, rPx).toFixed(1)}px at 50% 50%)`;
        maskEl.style.clipPath = clip;
        maskEl.style.setProperty('-webkit-clip-path', clip);
      }
      const scaleVal = 0.62 + easedOpen * 0.1 + easedPush * 0.28;
      contentEl.style.transform = `scale(${scaleVal.toFixed(4)})`;
      if (layerEl) {
        const layerOp = 1 - clamp01((pushT - 0.72) / 0.26);
        layerEl.style.opacity = layerOp.toFixed(3);
      }
    }
  }, [canUse3D, easedOpen, easedPush, pushT, reducedMotion]);

  const portalInteractive = reducedMotion || stageProgress >= 0.38;

  // Hero headline/footer fade out cleanly as camera pushes into the lens
  const heroOverlayOpacity = reducedMotion ? 0 : 1 - clamp01((lensProgress - 0.48) / 0.24);
  const lensLayerOpacity = reducedMotion ? 0 : 1 - clamp01((pushT - 0.72) / 0.26);

  const heroFStopLabel = useMemo(() => {
    const stops = ['f/16', 'f/11', 'f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2.0', 'f/1.4'];
    const idx = Math.min(stops.length - 1, Math.floor(openT * stops.length));
    return stops[idx];
  }, [openT]);

  // --- "Watch a shot get fixed" phase runs over stageProgress 0.42 -> 1.00 ---
  const fixProgress = reducedMotion ? 1 : clamp01((stageProgress - 0.42) / 0.58);
  const lightStroke = clamp01((fixProgress - 0.03) / 0.14);
  const frameStroke = clamp01((fixProgress - 0.22) / 0.17);
  const horizonStroke = clamp01((fixProgress - 0.43) / 0.14);
  const cameraStroke = clamp01((fixProgress - 0.61) / 0.13);
  const transformT = reducedMotion ? 1 : clamp01((fixProgress - 0.77) / 0.16);
  const marksFade = reducedMotion ? 0 : 1 - clamp01((fixProgress - 0.75) / 0.08);
  const showInteractiveCompare = reducedMotion || fixProgress >= 0.91;

  const activeStageIndex = useMemo(() => {
    if (reducedMotion || fixProgress >= 0.77) return 4;
    if (fixProgress >= 0.61) return 3;
    if (fixProgress >= 0.43) return 2;
    if (fixProgress >= 0.22) return 1;
    return 0;
  }, [fixProgress, reducedMotion]);

  const activeStage = FIX_STAGES[activeStageIndex];

  const jumpToFixStage = (stageIdx: number) => {
    const fixTargets = [0.12, 0.34, 0.54, 0.7, 0.98];
    const targetFix = fixTargets[stageIdx] ?? 0;
    const targetUnified = 0.42 + targetFix * 0.58;
    if (reducedMotion || !portalTriggerRef.current) {
      setStageProgress(targetUnified);
      return;
    }
    const st = portalTriggerRef.current;
    const targetY = st.start + (st.end - st.start) * targetUnified;
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  };

  const updateCompareFromClientX = (clientX: number) => {
    const box = compareBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = clamp01((clientX - rect.left) / rect.width) * 100;
    setCompareSlider(pct);
  };

  const handleSampleLaunch = async (sample: SamplePhotoAsset) => {
    setLoadingSampleId(sample.id);
    try {
      await onSelectSample(sample);
    } finally {
      setLoadingSampleId(null);
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07090C] text-[#EEF1F4] selection:bg-[#E5383B] selection:text-white">
      {/* Global React Bits LightRays WebGL2 Background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={1}
          lightSpread={0.55}
          rayLength={3}
          glow={0.65}
          haze={0.28}
          followMouse={!isMobile}
          mouseInfluence={0.12}
          cursorShadow={!isMobile}
          clickPulse={!isMobile}
          intro={!reducedMotion}
        />
      </div>

      {/* ================================================================= */}
      {/* SECTIONS 1 & 2 UNIFIED: 3D LENS OPTICAL PORTAL -> SHOT GETS FIXED */}
      {/* All Section 2 content lives INSIDE the opening aperture and       */}
      {/* expands pixel-locked to the lens blades until 100% full screen.   */}
      {/* ================================================================= */}
      <section
        ref={portalSectionRef}
        className="relative z-10 flex min-h-screen w-full items-center justify-center overflow-hidden bg-transparent"
      >
        {/* Hero-scoped React Bits Crosshair (only while viewing lens hero) */}
        {lensLayerOpacity > 0.15 && (
          <Crosshair containerRef={portalSectionRef} color="rgba(255, 217, 160, 0.3)" />
        )}

        {/* --------------------------------------------------------------- */}
        {/* LAYER A (z-10): LIVE CONTENT REVEALED INSIDE THE LENS APERTURE  */}
        {/* Clipped pixel-for-pixel to the 3D iris hole & metal throat      */}
        {/* --------------------------------------------------------------- */}
        <div
          ref={portalMaskRef}
          style={{
            clipPath: reducedMotion ? 'none' : 'circle(0px at 50% 55.4%)',
            willChange: 'clip-path',
          }}
          className={`absolute inset-0 z-10 flex items-center justify-center bg-[#0B0E12]/90 backdrop-blur-[2px] ${
            portalInteractive ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          <div
            ref={portalContentRef}
            style={{
              transform: reducedMotion ? 'scale(1)' : 'scale(0.62)',
              willChange: 'transform',
            }}
            className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-8 pt-20 sm:px-6"
          >
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
              {/* LEFT (6 cols): Calibrated Optical Contact-Sheet Mount */}
              <div className="lg:col-span-6">
                <div className="mx-auto max-w-[440px] rounded-2xl border border-white/12 bg-[#0E1217]/95 p-3 shadow-[0_40px_100px_-30px_rgba(0,0,0,0.95)] sm:p-4">
                  {/* Contact-sheet optical telemetry bar */}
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

                  {/* Portrait Optical Stage */}
                  <div
                    ref={compareBoxRef}
                    onPointerDown={(e) => {
                      if (!showInteractiveCompare) return;
                      draggingSliderRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      updateCompareFromClientX(e.clientX);
                    }}
                    onPointerMove={(e) => {
                      if (!draggingSliderRef.current || !showInteractiveCompare) return;
                      updateCompareFromClientX(e.clientX);
                    }}
                    onPointerUp={() => {
                      draggingSliderRef.current = false;
                    }}
                    className={`relative aspect-[3/4] max-h-[58vh] w-full overflow-hidden rounded-lg bg-[#080A0D] ring-1 ring-white/10 ${
                      showInteractiveCompare ? 'cursor-ew-resize select-none' : ''
                    }`}
                  >
                    {/* Original backlit portrait (subtly levels & reframes as transform completes) */}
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
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Fixed side-lit portrait: crossfades in during transform, then becomes right side of split compare */}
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
                        className="h-full w-full object-cover"
                      />
                    </div>

                    {/* Precision Layered SVG Coaching Marks (zero chunky text halos) */}
                    {marksFade > 0.01 && (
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

                        {/* Delicate optical corner ticks */}
                        <g stroke="#FFFFFF" strokeOpacity="0.32" strokeWidth="0.35" fill="none">
                          <path d="M 4 10 L 4 4 L 10 4" />
                          <path d="M 90 4 L 96 4 L 96 10" />
                          <path d="M 4 123 L 4 129 L 10 129" />
                          <path d="M 90 129 L 96 129 L 96 123" />
                        </g>

                        {/* Stage 1: Backlight rays & warm highlight zone (Warm Gold) */}
                        {lightStroke > 0.01 && (
                          <g opacity={activeStageIndex === 0 ? 1 : 0.28}>
                            <rect
                              x="0"
                              y="0"
                              width="100"
                              height="70"
                              fill="url(#fix-backlight-glow)"
                              opacity={lightStroke}
                            />
                            {/* Backlight origin ring at top doorway */}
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

                            {/* Curved backlight arrow pointing onto the back of her head */}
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

                        {/* Stage 2: Rule-of-thirds grid, subject contour & shift arrow (Grease-Pencil Red) */}
                        {frameStroke > 0.01 && (
                          <g opacity={activeStageIndex === 1 ? 1 : 0.25}>
                            {/* Subtle thirds grid */}
                            <g stroke="#FFD9A0" strokeOpacity="0.4" strokeWidth="0.32" strokeDasharray="1.8 2">
                              <line x1="33.3" y1="0" x2="33.3" y2="133" />
                              <line x1="66.7" y1="0" x2="66.7" y2="133" />
                              <line x1="0" y1="44.3" x2="100" y2="44.3" />
                              <line x1="0" y1="88.6" x2="100" y2="88.6" />
                            </g>

                            {/* Subject halo ellipse */}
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

                            {/* Shift arrow to right-third intersection */}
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
                              <>
                                <circle
                                  cx="66.7"
                                  cy="44.3"
                                  r="2.4"
                                  fill="#E5383B"
                                  stroke="#FFFFFF"
                                  strokeWidth="0.7"
                                />
                              </>
                            )}
                          </g>
                        )}

                        {/* Stage 3: True level dashed line vs 3° tilted horizon */}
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
                            <circle
                              cx="50"
                              cy="78"
                              r="1.6"
                              fill="#FFFFFF"
                              stroke="#0A0C0F"
                              strokeWidth="0.6"
                            />
                          </g>
                        )}

                        {/* Stage 4: Camera physical step-left + lower height path */}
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
                    )}

                    {/* Crisp Frosted China-Marker Coach Callout anchored cleanly at bottom (zero ugly black SVG stroke!) */}
                    {!showInteractiveCompare && (
                      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10">
                        <div className="flex items-center justify-between gap-3 rounded-lg border border-white/15 bg-[#0A0D11]/88 px-3.5 py-2.5 shadow-xl backdrop-blur-md">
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
                            <p className="font-hand mt-0.5 truncate text-lg font-bold leading-snug text-[#EEF1F4]">
                              “{activeStage.note}”
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#FFD9A0]">
                            {activeStage.metricBefore}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Draggable Before/After Split Handle (Stage 5) */}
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
                        <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#0E1114]/84 px-2.5 py-1 text-[11px] font-semibold text-[#EEF1F4] backdrop-blur-sm">
                          Before · Backlit
                        </span>
                        <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#E5383B] px-2.5 py-1 text-[11px] font-semibold text-white">
                          After · Side-lit
                        </span>
                      </>
                    )}
                  </div>

                  {/* Bottom bar: scrub slider on Step 5 OR sleek continuous progress hairline */}
                  {showInteractiveCompare ? (
                    <div className="mt-3 flex items-center gap-3 px-1">
                      <span className="text-[11px] font-medium text-[#8E98A1]">Before</span>
                      <input
                        type="range"
                        min={5}
                        max={95}
                        value={Math.round(compareSlider)}
                        onChange={(e) => setCompareSlider(Number(e.target.value))}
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
                            onClick={() => jumpToFixStage(idx)}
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

              {/* RIGHT (6 cols): Editorial Header + Interactive 5-Step Storyboard Rail */}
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

                {/* Hairline-divided interactive 5-step storyboard */}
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
                        onClick={() => jumpToFixStage(idx)}
                        className={`group relative block w-full text-left transition-colors ${
                          isActive
                            ? 'bg-white/[0.045] px-4 py-4 sm:px-5 sm:py-5'
                            : 'px-4 py-3 hover:bg-white/[0.025] sm:px-5'
                        }`}
                      >
                        {/* Active progress rail */}
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[2.5px] transition-opacity duration-200"
                          style={{
                            backgroundColor: stage.accent,
                            opacity: isActive ? 1 : 0,
                          }}
                        />

                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-baseline gap-3 min-w-0">
                            <span
                              className={`font-mono text-xs tabular-nums ${
                                isActive
                                  ? 'font-semibold text-[#FFD9A0]'
                                  : isPast
                                    ? 'text-[#EEF1F4]/60'
                                    : 'text-[#6F7982]'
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
                              isActive ? 'text-[#EEF1F4]' : 'text-[#6F7982]'
                            }`}
                          >
                            {isActive ? stage.label : stage.metricAfter}
                          </span>
                        </div>

                        {isActive && (
                          <div className="mt-2.5 pl-7">
                            <p className="text-sm leading-relaxed text-[#B8C2CC]">{stage.body}</p>
                            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3 text-xs">
                              <span className="font-hand text-base text-[#FFD9A0]">
                                “{stage.note}”
                              </span>
                              <span className="font-mono text-[11px] tabular-nums text-[#8E98A1]">
                                {stage.metricBefore}{' '}
                                <span className="mx-1 text-[#E5383B]">→</span>
                                <span className="font-semibold text-[#EEF1F4]">
                                  {stage.metricAfter}
                                </span>
                              </span>
                            </div>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Direct jump from story to live camera */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={onOpenCamera}
                    className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#E5383B] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#CF2D30]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Try this on your own shot</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <span className="text-xs text-[#6F7982]">
                    Keep scrolling to step through all 5 fixes
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* --------------------------------------------------------------- */}
        {/* LAYER B (z-20): FULL-VIEWPORT 3D CAMERA LENS IN FRONT OF PORTAL */}
        {/* Always mounted while in view so useFrame keeps clip-path locked */}
        {/* --------------------------------------------------------------- */}
        {!reducedMotion && (
          <div
            ref={lensLayerRef}
            className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center"
          >
            {canUse3D ? (
              <Suspense
                fallback={
                  <ApertureLens2DSvg
                    progress={lensProgress}
                    reducedMotion={reducedMotion}
                    className="h-full w-full pt-16"
                  />
                }
              >
                <ApertureLens3D
                  scrollProgressRef={lensScrollRef}
                  mouseRef={mouseRef}
                  portalMaskRef={portalMaskRef}
                  portalContentRef={portalContentRef}
                  lensLayerRef={lensLayerRef}
                  isVisible={portalInView}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            ) : (
              <ApertureLens2DSvg
                progress={lensProgress}
                reducedMotion={reducedMotion}
                className="h-full w-full pt-16"
              />
            )}
          </div>
        )}

        {/* --------------------------------------------------------------- */}
        {/* LAYER C (z-30): HERO TRUEFOCUS HEADLINE & BOTTOM LENS BAR       */}
        {/* --------------------------------------------------------------- */}
        {!reducedMotion && heroOverlayOpacity > 0.01 && (
          <div
            style={{ opacity: heroOverlayOpacity }}
            className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-between px-4 pb-8 pt-20 sm:px-6 sm:pt-24"
          >
            <div className="mx-auto max-w-4xl text-center">
              <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl lg:text-[3.4rem] lg:leading-[1.08]">
                <TrueFocus
                  sentence="Find your light. Frame your story."
                  borderColor="#E5383B"
                  glowColor="rgba(229, 56, 59, 0.5)"
                  blurAmount={1.5}
                  animationDuration={0.42}
                  pauseBetweenAnimations={0.95}
                />
              </h1>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[#96A0AA] sm:text-base">
                Scroll to open the aperture and step straight through the lens into AAKSHA.
              </p>
            </div>

            <div className="flex w-full max-w-5xl flex-col items-center gap-3 sm:flex-row sm:justify-between">
              <div className="flex items-center gap-3 font-mono text-xs text-[#96A0AA]">
                <span className="text-[#FFD9A0]">{heroFStopLabel}</span>
                <span aria-hidden="true">·</span>
                <span>50mm prime</span>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#96A0AA]">
                <ArrowDown className="h-3.5 w-3.5 text-[#FFD9A0]" aria-hidden="true" />
                <span>Scroll to open the lens</span>
              </div>

              <div className="pointer-events-auto">
                <StarBorder
                  type="button"
                  onClick={onOpenCamera}
                  color="#FFD9A0"
                  speed="4.5s"
                  innerClassName="min-h-[42px] bg-[#14181D] px-4 py-2 text-xs font-semibold text-[#EEF1F4] transition-colors hover:bg-[#E5383B] hover:text-white"
                >
                  Open camera
                </StarBorder>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ================================================================= */}
      {/* SECTION 3: ScrollVelocity Outlined Type Strip                     */}
      {/* ================================================================= */}
      <section
        aria-label="Photography fundamentals"
        className="relative z-10 overflow-hidden border-y border-white/10 bg-[#07090C]/72 py-10 backdrop-blur-[2px] sm:py-14"
      >
        <div className="relative z-10">
          <ScrollVelocity
            texts={[
              'Rule of thirds   Golden hour   Leading lines   Side light   Negative space   Low angle',
              'Rule of thirds   Golden hour   Leading lines   Side light   Negative space   Low angle',
            ]}
            velocity={52}
            className="font-display text-stroke-camera text-4xl font-bold sm:text-6xl lg:text-7xl"
          />
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 4: "What AAKSHA does" using solid opaque ScrollStack      */}
      {/* + React Bits TiltedCard 3D spring hover over Lightfall            */}
      {/* ================================================================= */}
      <section className="relative z-10 overflow-x-clip bg-[#07090C]/62 px-4 py-20 sm:px-6 sm:py-28">
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mb-12 max-w-2xl">
            <ScrollFloat
              as="h2"
              textClassName="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl"
            >
              What AAKSHA does
            </ScrollFloat>
            <p className="mt-3 text-base text-[#96A0AA]">
              Five focused tools built to coach the shot in your hands, not after you leave the scene.
            </p>
          </div>

          <ScrollStack itemDistance={32} itemStackDistance={18} baseTopOffset={84}>
            <ScrollStackItem>
              <TiltedCard
                containerWidth="100%"
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={5.5}
                scaleOnHover={1.015}
                glare={0.42}
                glareColor="#FFD9A0"
                shadow={0.52}
                radius={12}
                smoothness={0.62}
                intro={false}
                showTooltip={false}
              >
                <article className="grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 bg-[#14181D] p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <span className="font-mono text-xs text-[#FFD9A0]">01 · Live coach</span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                      Real-time cues inside the viewfinder
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                      Point your camera and get one plain-language adjustment every few seconds — lighting direction, chin height, or horizon tilt — before you press the shutter.
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <LiveCoachDemo />
                  </div>
                </article>
              </TiltedCard>
            </ScrollStackItem>

            <ScrollStackItem>
              <TiltedCard
                containerWidth="100%"
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={5.5}
                scaleOnHover={1.015}
                glare={0.42}
                glareColor="#FFD9A0"
                shadow={0.52}
                radius={12}
                smoothness={0.62}
                intro={false}
                showTooltip={false}
              >
                <article className="grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 bg-[#161B21] p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <span className="font-mono text-xs text-[#FFD9A0]">02 · Light meter</span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                      Read shadows before they clip
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                      See immediately when a bright doorway crushes facial detail, and watch the tonal curve balance as you turn toward soft side light.
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <LightMeterDemo />
                  </div>
                </article>
              </TiltedCard>
            </ScrollStackItem>

            <ScrollStackItem>
              <TiltedCard
                containerWidth="100%"
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={5.5}
                scaleOnHover={1.015}
                glare={0.42}
                glareColor="#FFD9A0"
                shadow={0.52}
                radius={12}
                smoothness={0.62}
                intro={false}
                showTooltip={false}
              >
                <article className="grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 bg-[#181D24] p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <span className="font-mono text-xs text-[#FFD9A0]">03 · Pose ideas</span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                      Natural direction anyone can follow
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                      Skip stiff “say cheese” portraits. Get three concrete shoulder, hand, and stance adjustments tailored to the room you are standing in.
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <PoseIdeasDemo />
                  </div>
                </article>
              </TiltedCard>
            </ScrollStackItem>

            <ScrollStackItem>
              <TiltedCard
                containerWidth="100%"
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={5.5}
                scaleOnHover={1.015}
                glare={0.42}
                glareColor="#FFD9A0"
                shadow={0.52}
                radius={12}
                smoothness={0.62}
                intro={false}
                showTooltip={false}
              >
                <article className="grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 bg-[#1A2027] p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <span className="font-mono text-xs text-[#FFD9A0]">04 · Retake and compare</span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                      See exactly what improved
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                      Pin your top coaching notes to the studio viewfinder, take the next frame, and wipe side by side to verify your light and framing fix.
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <RetakeCompareDemo />
                  </div>
                </article>
              </TiltedCard>
            </ScrollStackItem>

            <ScrollStackItem>
              <TiltedCard
                containerWidth="100%"
                containerHeight="auto"
                imageWidth="100%"
                imageHeight="auto"
                rotateAmplitude={5.5}
                scaleOnHover={1.015}
                glare={0.42}
                glareColor="#FFD9A0"
                shadow={0.52}
                radius={12}
                smoothness={0.62}
                intro={false}
                showTooltip={false}
              >
                <article className="grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 bg-[#1C222A] p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12">
                  <div className="lg:col-span-5">
                    <span className="font-mono text-xs text-[#FFD9A0]">05 · Practice</span>
                    <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                      Five-minute drills from your own shots
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                      Turn recurring habits — tilted horizons, cluttered edges, flat light — into focused exercises you can finish before your coffee cools.
                    </p>
                  </div>
                  <div className="lg:col-span-7">
                    <PracticeCardDemo onTryPractice={onOpenPractice} />
                  </div>
                </article>
              </TiltedCard>
            </ScrollStackItem>
          </ScrollStack>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 5: Shooting Modes — Full Edge-to-Edge Scroll FlexCarousel */}
      {/* ================================================================= */}
      <section
        ref={modesSectionRef}
        className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/70 py-20 sm:py-28"
      >
        <div className="mx-auto mb-6 max-w-6xl px-4 text-center sm:px-6">
          <ScrollFloat
            as="h2"
            textClassName="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl"
          >
            Seven shooting modes
          </ScrollFloat>
          <p className="mx-auto mt-3 max-w-xl text-base text-[#96A0AA]">
            Scroll or drag across the full optical ribbon, click any frame to focus, or launch the centered mode in Setup.
          </p>
        </div>

        {/* Full edge-to-edge 100vw FlexCarousel driven by page scroll + drag */}
        <div className="relative h-[410px] w-full sm:h-[580px]">
          <FlexCarousel
            items={flexCarouselItems}
            preset="liquid"
            intro="rise"
            fit="portrait"
            cardHeight={0.6}
            gap={18}
            radius={14}
            squeeze={0.22}
            liquid={0.32}
            focusOnClick={true}
            captions={true}
            captureWheel={false}
            scrollProgressRef={modesScrollRef}
            scrollSensitivity={1.25}
            onChange={(idx) => setActiveModeIndex(idx)}
          />
        </div>

        <div className="mt-5 flex justify-center px-4">
          <StarBorder
            type="button"
            onClick={() => onSelectModeForSetup(activeGalleryMode.mode)}
            color="#FFD9A0"
            speed="4.2s"
            innerClassName="min-h-[46px] bg-[#14181D] px-6 py-2.5 text-sm font-semibold text-[#EEF1F4] transition-colors hover:bg-[#E5383B] hover:text-white"
          >
            Open {activeGalleryMode.label} mode in Setup
          </StarBorder>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 6: Privacy with ScrollReveal over Lightfall               */}
      {/* ================================================================= */}
      <section className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/58 px-4 py-24 sm:px-6 sm:py-36">
        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="mb-6 flex items-center gap-2 text-sm text-[#FFD9A0]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Built private by default</span>
          </div>

          <ScrollReveal
            baseOpacity={0.16}
            baseRotation={1.5}
            blurStrength={3}
            textClassName="font-display text-3xl font-bold leading-[1.24] tracking-[-0.025em] text-[#EEF1F4] sm:text-5xl"
          >
            Your photos stay in your browser. Frames go to Gemini only to create your tips, and nothing is stored. Clear everything with one tap.
          </ScrollReveal>
        </div>
      </section>

      {/* ================================================================= */}
      {/* SECTION 7: Final Call to Action over Lightfall                    */}
      {/* ================================================================= */}
      <section className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/72 px-4 pb-28 pt-20 sm:px-6 sm:py-32">

        <div className="relative z-10 mx-auto max-w-4xl text-center">
          <ScrollFloat
            as="h2"
            textClassName="font-display text-4xl font-bold tracking-[-0.035em] text-[#EEF1F4] sm:text-6xl"
          >
            Your next photo starts here
          </ScrollFloat>

          <p className="mx-auto mt-4 max-w-lg text-base text-[#96A0AA]">
            Open your live camera for immediate grease-pencil coaching, or inspect a sample photo on the light table first.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <ClickSpark sparkColor="#E5383B" sparkRadius={34} sparkCount={10}>
              <Magnet padding={44} magnetStrength={4}>
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="inline-flex min-h-[52px] items-center gap-2.5 rounded-md bg-[#E5383B] px-7 py-3 text-base font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#cf2c30] hover:shadow-[0_14px_34px_-10px_rgba(229,56,59,0.75)]"
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span>Open camera</span>
                </button>
              </Magnet>
            </ClickSpark>

            <StarBorder
              type="button"
              onClick={() => setSamplesOpen((prev) => !prev)}
              color="#FFD9A0"
              speed="4.2s"
              innerClassName="min-h-[50px] bg-[#14181D] px-6 py-3 text-base font-medium text-[#EEF1F4] transition-colors hover:bg-[#1B2128] hover:text-[#FFD9A0]"
            >
              <ImageIcon className="h-4 w-4" aria-hidden="true" />
              <span>Try with a sample photo</span>
            </StarBorder>
          </div>

          {/* Expandable sample photo picker with React Bits TiltedCard + parallax layer */}
          {samplesOpen && (
            <div className="mt-10 grid grid-cols-1 gap-5 text-left sm:grid-cols-3">
              {SAMPLE_PHOTOS.map((sample, idx) => {
                const isBusy = loadingSampleId === sample.id;
                return (
                  <TiltedCard
                    key={sample.id}
                    imageSrc={sample.url}
                    altText={sample.alt}
                    captionText={isBusy ? 'Opening on light table…' : sample.title}
                    containerWidth="100%"
                    containerHeight="260px"
                    imageWidth="100%"
                    imageHeight="260px"
                    rotateAmplitude={11}
                    scaleOnHover={1.04}
                    glare={0.48}
                    glareColor="#FFD9A0"
                    shadow={0.55}
                    radius={12}
                    introDelay={idx * 70}
                    showTooltip={true}
                    onClick={() => {
                      if (!loadingSampleId) handleSampleLaunch(sample);
                    }}
                    className={loadingSampleId ? 'opacity-65' : ''}
                  >
                    <TiltedCardLayer depth={22}>
                      <div className="flex h-full w-full flex-col justify-end bg-gradient-to-t from-[#0E1114]/92 via-[#0E1114]/35 to-transparent p-4">
                        <span className="font-display block text-base font-bold text-[#EEF1F4]">
                          {isBusy ? 'Opening on light table…' : sample.title}
                        </span>
                        <span className="mt-1 block text-xs text-[#C6CFD8]">{sample.subtitle}</span>
                      </div>
                    </TiltedCardLayer>
                  </TiltedCard>
                );
              })}
            </div>
          )}

          <p className="mt-14 text-xs text-[#707A85]">
            AAKSHA · Personal photography coach
          </p>
        </div>
      </section>
    </div>
  );
};

export default LandingScreen;
