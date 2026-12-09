import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { ArrowDown, Camera, Image as ImageIcon } from 'lucide-react';
import { SAMPLE_PHOTOS, type SamplePhotoAsset } from '../lib/samples';
import type { ShootingMode } from '../types';
import { useReducedMotion } from '../hooks/useReducedMotion';
import ApertureLens2DSvg from '../components/ApertureLens2DSvg';
import { LightRays } from '../components/reactbits/LightRays';
import { StarBorder } from '../components/reactbits/StarBorder';
import { TrueFocus } from '../components/reactbits/TrueFocus';
import { Crosshair } from '../components/reactbits/Crosshair';
import {
  DesktopShotFixContent,
  MobileShotFixSection,
} from '../components/landing/ShotFixStage';
import { LandingSections } from '../components/landing/LandingSections';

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

  const [isCompact, setIsCompact] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );
  const [canUse3D, setCanUse3D] = useState<boolean>(false);
  const [portalInView, setPortalInView] = useState<boolean>(true);
  const [stageProgress, setStageProgress] = useState<number>(reducedMotion ? 1 : 0);
  const [mobileFixStage, setMobileFixStage] = useState<number>(0);
  const [compareSlider, setCompareSlider] = useState<number>(52);
  const [heroSamplesOpen, setHeroSamplesOpen] = useState<boolean>(false);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);

  const portalSectionRef = useRef<HTMLElement | null>(null);
  const portalMaskRef = useRef<HTMLDivElement | null>(null);
  const portalContentRef = useRef<HTMLDivElement | null>(null);
  const lensLayerRef = useRef<HTMLDivElement | null>(null);
  const portalTriggerRef = useRef<ScrollTrigger | null>(null);
  const modesSectionRef = useRef<HTMLElement | null>(null);
  const modesScrollRef = useRef<number>(0);
  const lensScrollRef = useRef<number>(reducedMotion ? 1 : 0);
  const mouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const updateMedia = () => {
      const compact = window.innerWidth < 1024;
      setIsCompact(compact);
      setCanUse3D(!compact && !reducedMotion && detectHardwareWebGL());
    };
    updateMedia();
    window.addEventListener('resize', updateMedia, { passive: true });
    return () => window.removeEventListener('resize', updateMedia);
  }, [reducedMotion]);

  useEffect(() => {
    if (isCompact) {
      setPortalInView(false);
      return;
    }
    const el = portalSectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => setPortalInView(entries[0]?.isIntersecting ?? false),
      { threshold: 0.01 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isCompact]);

  useEffect(() => {
    if (reducedMotion || isCompact) return;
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
  }, [isCompact, reducedMotion]);

  useEffect(() => {
    if (reducedMotion || isCompact) {
      lensScrollRef.current = 0.58;
      setStageProgress(1);
      return;
    }

    const lenis = new Lenis({ duration: 1.0, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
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
            lensScrollRef.current = clamp01(p / 0.42);
            const q = Math.round(p * 60) / 60;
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
  }, [isCompact, reducedMotion]);

  const lensProgress = reducedMotion || isCompact ? 1 : clamp01(stageProgress / 0.42);
  const openT = clamp01(lensProgress / 0.56);
  const easedOpen = 1 - Math.pow(1 - openT, 2.1);
  const pushT = clamp01((lensProgress - 0.56) / 0.44);
  const easedPush = pushT * pushT * (3 - 2 * pushT);

  useEffect(() => {
    if (isCompact) return;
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
        layerEl.style.opacity = (1 - clamp01((pushT - 0.72) / 0.26)).toFixed(3);
      }
    }
  }, [canUse3D, easedOpen, easedPush, isCompact, pushT, reducedMotion]);

  const portalInteractive = reducedMotion || isCompact || stageProgress >= 0.38;
  const heroOverlayOpacity = reducedMotion || isCompact ? 0 : 1 - clamp01((lensProgress - 0.48) / 0.24);
  const lensLayerOpacity = reducedMotion || isCompact ? 0 : 1 - clamp01((pushT - 0.72) / 0.26);

  const heroFStopLabel = useMemo(() => {
    const stops = ['f/16', 'f/11', 'f/8', 'f/5.6', 'f/4', 'f/2.8', 'f/2.0', 'f/1.4'];
    return stops[Math.min(stops.length - 1, Math.floor(openT * stops.length))];
  }, [openT]);

  const fixProgress = reducedMotion ? 1 : clamp01((stageProgress - 0.42) / 0.58);
  const lightStroke = isCompact ? (mobileFixStage === 0 ? 1 : 0) : clamp01((fixProgress - 0.03) / 0.14);
  const frameStroke = isCompact ? (mobileFixStage === 1 ? 1 : 0) : clamp01((fixProgress - 0.22) / 0.17);
  const horizonStroke = isCompact ? (mobileFixStage === 2 ? 1 : 0) : clamp01((fixProgress - 0.43) / 0.14);
  const cameraStroke = isCompact ? (mobileFixStage === 3 ? 1 : 0) : clamp01((fixProgress - 0.61) / 0.13);
  const transformT = isCompact
    ? mobileFixStage === 4
      ? 1
      : 0
    : reducedMotion
      ? 1
      : clamp01((fixProgress - 0.77) / 0.16);
  const marksFade = isCompact
    ? mobileFixStage === 4
      ? 0
      : 1
    : reducedMotion
      ? 0
      : 1 - clamp01((fixProgress - 0.75) / 0.08);
  const showInteractiveCompare = isCompact
    ? mobileFixStage === 4
    : reducedMotion || fixProgress >= 0.91;

  const activeStageIndex = useMemo(() => {
    if (isCompact) return mobileFixStage;
    if (reducedMotion || fixProgress >= 0.77) return 4;
    if (fixProgress >= 0.61) return 3;
    if (fixProgress >= 0.43) return 2;
    if (fixProgress >= 0.22) return 1;
    return 0;
  }, [fixProgress, isCompact, mobileFixStage, reducedMotion]);

  const jumpToFixStage = (stageIdx: number) => {
    if (isCompact) {
      setMobileFixStage(stageIdx);
      return;
    }
    const fixTargets = [0.12, 0.34, 0.54, 0.7, 0.98];
    const targetUnified = 0.42 + (fixTargets[stageIdx] ?? 0) * 0.58;
    if (reducedMotion || !portalTriggerRef.current) {
      setStageProgress(targetUnified);
      return;
    }
    const st = portalTriggerRef.current;
    window.scrollTo({ top: st.start + (st.end - st.start) * targetUnified, behavior: 'smooth' });
  };

  const handleSampleLaunch = async (sample: SamplePhotoAsset) => {
    setLoadingSampleId(sample.id);
    try {
      await onSelectSample(sample);
    } finally {
      setLoadingSampleId(null);
    }
  };

  const shotFixProps = {
    activeStageIndex,
    compareSlider,
    onChangeCompareSlider: setCompareSlider,
    onSelectStage: jumpToFixStage,
    onOpenCamera,
    lightStroke,
    frameStroke,
    horizonStroke,
    cameraStroke,
    transformT,
    marksFade,
    showInteractiveCompare,
  };

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#07090C] text-[#EEF1F4] selection:bg-[#E5383B] selection:text-white">
      <div className="pointer-events-none fixed inset-0 z-0">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={1}
          lightSpread={0.55}
          rayLength={3}
          glow={0.65}
          haze={0.28}
          followMouse={!isCompact}
          mouseInfluence={0.12}
          cursorShadow={!isCompact}
          clickPulse={!isCompact}
          intro={!reducedMotion && !isCompact}
        />
      </div>

      {isCompact ? (
        <>
          <section className="relative z-10 px-4 pb-10 pt-20 sm:px-6 sm:pb-14 sm:pt-24">
            <div className="mx-auto flex max-w-xl flex-col items-center text-center">
              <div className="relative mb-5 h-32 w-32 sm:h-40 sm:w-40" aria-hidden="true">
                <ApertureLens2DSvg progress={0.42} reducedMotion={true} className="h-full w-full" />
              </div>

              <div className="mb-3 inline-flex items-center gap-2 font-mono text-[11px] text-[#A8B2BC]">
                <span className="text-[#FFD9A0]">f/1.4</span>
                <span aria-hidden="true">·</span>
                <span>50mm prime</span>
                <span aria-hidden="true">·</span>
                <span>Real-time coach</span>
              </div>

              <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl">
                Find your light. Frame your story.
              </h1>

              <p className="mt-3 max-w-md text-sm leading-relaxed text-[#A8B2BC] sm:text-base">
                Live viewfinder cues on lighting, framing, horizon, and natural posing — before you press the shutter.
              </p>

              <div className="mt-6 flex w-full max-w-sm flex-col gap-3 sm:max-w-md sm:flex-row sm:justify-center">
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#C92428] px-5 py-3 text-sm font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#AE1E22]"
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Open camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHeroSamplesOpen((prev) => !prev)}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-white/16 bg-[#14181D] px-5 py-3 text-sm font-medium text-[#EEF1F4] transition-colors active:scale-[0.98] hover:border-[#FFD9A0]/50"
                >
                  <ImageIcon className="h-4 w-4 shrink-0 text-[#FFD9A0]" aria-hidden="true" />
                  <span>Try a sample</span>
                </button>
              </div>

              {heroSamplesOpen && (
                <div className="mt-5 grid w-full max-w-md grid-cols-3 gap-2.5 text-left">
                  {SAMPLE_PHOTOS.map((sample) => {
                    const isBusy = loadingSampleId === sample.id;
                    return (
                      <button
                        key={sample.id}
                        type="button"
                        disabled={Boolean(loadingSampleId)}
                        onClick={() => handleSampleLaunch(sample)}
                        className="group overflow-hidden rounded-xl border border-white/12 bg-[#14181D] text-left transition-colors active:scale-[0.98] hover:border-[#FFD9A0]/50 disabled:opacity-60"
                      >
                        <div className="aspect-[4/5] w-full overflow-hidden bg-[#0A0D11]">
                          <img
                            src={sample.url}
                            alt={sample.alt}
                            loading="lazy"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="p-2">
                          <span className="block truncate text-[11px] font-semibold text-[#EEF1F4]">
                            {isBusy ? 'Opening…' : sample.title}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          <MobileShotFixSection {...shotFixProps} />
        </>
      ) : (
        <section
          ref={portalSectionRef}
          className="relative z-10 flex min-h-screen w-full items-center justify-center overflow-hidden bg-transparent"
        >
          {lensLayerOpacity > 0.15 && (
            <Crosshair containerRef={portalSectionRef} color="rgba(255, 217, 160, 0.3)" />
          )}

          <div
            ref={portalMaskRef}
            style={{
              clipPath: reducedMotion ? 'none' : 'circle(0px at 50% 55.4%)',
              willChange: 'clip-path',
            }}
            className={`absolute inset-0 z-10 flex items-center justify-center bg-[#0B0E12]/96 ${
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
              <DesktopShotFixContent {...shotFixProps} />
            </div>
          </div>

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
                    isVisible={portalInView && lensLayerOpacity > 0.01}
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
                    innerClassName="min-h-[42px] bg-[#14181D] px-4 py-2 text-xs font-semibold text-[#EEF1F4] transition-colors hover:bg-[#C92428] hover:text-white"
                  >
                    Open camera
                  </StarBorder>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <LandingSections
        isCompact={isCompact}
        modesSectionRef={modesSectionRef}
        modesScrollRef={modesScrollRef}
        loadingSampleId={loadingSampleId}
        onOpenCamera={onOpenCamera}
        onOpenPractice={onOpenPractice}
        onSelectModeForSetup={onSelectModeForSetup}
        onLaunchSample={handleSampleLaunch}
      />
    </div>
  );
};

export default LandingScreen;
