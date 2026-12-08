import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Grid3X3,
  Images,
  Package,
  PanelRightClose,
  PanelRightOpen,
  Radio,
  Ratio,
  RefreshCw,
  ShieldCheck,
  Smile,
  Sun,
  SwitchCamera,
  Upload,
  User,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { LightRays } from '../components/reactbits/LightRays';
import SplitText from '../components/reactbits/SplitText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import GlareHover from '../components/reactbits/GlareHover';
import StarBorder from '../components/reactbits/StarBorder';
import GooeyNav, { type GooeyNavItem } from '../components/reactbits/GooeyNav';
import { TiltedCard, TiltedCardLayer } from '../components/reactbits/TiltedCard';
import Magnet from '../components/reactbits/Magnet';
import ClickSpark from '../components/reactbits/ClickSpark';
import { useCamera } from '../hooks/useCamera';
import { captureVideoFrame, computeLiveMetersFromVideo } from '../lib/imageAnalysis';
import { fetchLiveCoachTip } from '../lib/gemini';
import { fileToDataUrl, SAMPLE_PHOTOS, type SamplePhotoAsset } from '../lib/samples';
import type { LiveCoachTip, LiveMeters, ShootingMode, UserPreferences } from '../types';

interface StudioScreenProps {
  preferences: UserPreferences;
  onChangePreferences: (patch: Partial<UserPreferences>) => void;
  onCapturePhoto: (dataUrl: string, label: string, modeOverride?: ShootingMode) => void;
  onSelectSample: (sample: SamplePhotoAsset) => void;
  pinnedTips: string[];
  onClearPinnedTips: () => void;
  onCameraActiveChange: (active: boolean) => void;
  onLiveCoachActiveChange: (active: boolean) => void;
}

const MODES: { id: ShootingMode; shortLabel: string; icon: React.ReactNode }[] = [
  { id: 'Portrait', shortLabel: 'Portrait', icon: <User className="h-3.5 w-3.5" /> },
  { id: 'Group', shortLabel: 'Group', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'Selfie', shortLabel: 'Selfie', icon: <Smile className="h-3.5 w-3.5" /> },
  { id: 'Food', shortLabel: 'Food', icon: <Utensils className="h-3.5 w-3.5" /> },
  { id: 'Product', shortLabel: 'Product', icon: <Package className="h-3.5 w-3.5" /> },
  { id: 'Travel/Landscape', shortLabel: 'Travel', icon: <Compass className="h-3.5 w-3.5" /> },
  { id: 'Street', shortLabel: 'Street', icon: <Building2 className="h-3.5 w-3.5" /> },
];

function speakTip(text: string, language: UserPreferences['language']) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'Hindi' ? 'hi-IN' : language === 'Marathi' ? 'mr-IN' : 'en-US';
    utter.rate = 1.04;
    window.speechSynthesis.speak(utter);
  } catch {
    // Speech synthesis unavailable
  }
}

export const StudioScreen: React.FC<StudioScreenProps> = ({
  preferences,
  onChangePreferences,
  onCapturePhoto,
  onSelectSample,
  pinnedTips,
  onClearPinnedTips,
  onCameraActiveChange,
  onLiveCoachActiveChange,
}) => {
  const {
    videoRef,
    status: cameraStatus,
    errorMessage: cameraError,
    facingMode,
    hasMultipleCameras,
    switchCamera,
    retryCamera,
  } = useCamera(preferences.consentGiven);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string>('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Desktop optical inspector rail toggle & mobile bottom sheet
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  // Viewfinder framing overlays
  const [showThirds, setShowThirds] = useState(true);
  const [showGolden, setShowGolden] = useState(false);
  const [showCenterCross, setShowCenterCross] = useState(false);
  const [showSpiritLevel, setShowSpiritLevel] = useState(false);
  const [rollDeg, setRollDeg] = useState<number | null>(null);
  const [orientationNeedsPermission, setOrientationNeedsPermission] = useState(false);

  // On-device meters computed every 500ms
  const [meters, setMeters] = useState<LiveMeters | null>(null);

  // Live coach adaptive polling (8s base, 20s backoff on 429, skips unchanged static frames)
  const [liveCoachOn, setLiveCoachOn] = useState(false);
  const [liveTip, setLiveTip] = useState<LiveCoachTip | null>(null);
  const [liveError, setLiveError] = useState<string>('');
  const [liveBusy, setLiveBusy] = useState(false);
  const lastTipRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    onCameraActiveChange(cameraStatus === 'ready');
    return () => onCameraActiveChange(false);
  }, [cameraStatus, onCameraActiveChange]);

  useEffect(() => {
    onLiveCoachActiveChange(liveCoachOn);
    return () => onLiveCoachActiveChange(false);
  }, [liveCoachOn, onLiveCoachActiveChange]);

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => {
      setIsOffline(true);
      setLiveCoachOn(false);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Local 500ms live meters loop (zero network)
  useEffect(() => {
    if (cameraStatus !== 'ready') {
      setMeters(null);
      return;
    }

    const interval = window.setInterval(() => {
      if (document.hidden || !videoRef.current) return;
      const computed = computeLiveMetersFromVideo(videoRef.current);
      if (computed) setMeters(computed);
    }, 500);

    return () => window.clearInterval(interval);
  }, [cameraStatus, videoRef]);

  // DeviceOrientation spirit level
  useEffect(() => {
    if (!showSpiritLevel || typeof window === 'undefined') {
      setRollDeg(null);
      return;
    }

    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      setOrientationNeedsPermission(true);
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number') {
        setRollDeg(Number(Math.max(-45, Math.min(45, e.gamma)).toFixed(1)));
      }
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [showSpiritLevel]);

  const requestOrientationAccess = async () => {
    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<string>;
    };
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const state = await DOE.requestPermission();
        if (state === 'granted') setOrientationNeedsPermission(false);
      } catch {
        setOrientationNeedsPermission(false);
      }
    }
  };

  // Live coach adaptive polling (8s base, 20s backoff on 429, skips unchanged static frames)
  useEffect(() => {
    if (!liveCoachOn || cameraStatus !== 'ready') {
      abortRef.current?.abort();
      abortRef.current = null;
      setLiveBusy(false);
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;
    let lastFrameSample = '';

    const scheduleNext = (delayMs: number) => {
      if (cancelled) return;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(runTick, delayMs);
    };

    const runTick = async () => {
      if (cancelled || document.hidden || !videoRef.current) return;
      const frame = captureVideoFrame(videoRef.current, 320, 0.58, facingMode === 'user');
      if (!frame) {
        scheduleNext(8000);
        return;
      }

      const sample = `${frame.length}:${frame.slice(120, 220)}:${frame.slice(-100)}`;
      if (lastFrameSample === sample && lastTipRef.current) {
        scheduleNext(6000);
        return;
      }
      lastFrameSample = sample;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLiveBusy(true);
      setLiveError('');

      let nextDelay = 8000;
      try {
        const result = await fetchLiveCoachTip(
          frame,
          preferences,
          lastTipRef.current || undefined,
          controller.signal
        );
        if (cancelled || document.hidden) return;
        setLiveTip(result);
        lastTipRef.current = result.tip;
        if (preferences.voiceTipsEnabled) {
          speakTip(result.tip, preferences.language);
        }
      } catch (err: unknown) {
        const errorObj = err as { name?: string; message?: string };
        if (errorObj?.name === 'AbortError' || cancelled) return;
        const msg = errorObj?.message || 'Live coach paused briefly.';
        const isLimited = /rate|429|quota|limit/i.test(msg);
        nextDelay = isLimited ? 20000 : 12000;
        setLiveError(isLimited ? 'Pacing live tips for a moment…' : msg);
      } finally {
        if (!cancelled) {
          setLiveBusy(false);
          scheduleNext(nextDelay);
        }
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        abortRef.current?.abort();
        setLiveCoachOn(false);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    runTick();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (timerId !== null) window.clearTimeout(timerId);
      abortRef.current?.abort();
      abortRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cameraStatus, facingMode, liveCoachOn, preferences, videoRef]);

  const handleShutter = useCallback(() => {
    if (cameraStatus !== 'ready' || !videoRef.current) return;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);
    setLiveCoachOn(false);
    const captured = captureVideoFrame(videoRef.current, 1200, 0.85, facingMode === 'user');
    if (captured) {
      onCapturePhoto(captured, `${preferences.shootingMode} capture`);
    }
  }, [cameraStatus, facingMode, onCapturePhoto, preferences.shootingMode, videoRef]);

  const processImageFile = useCallback(
    async (file: File) => {
      setUploadError('');
      try {
        const dataUrl = await fileToDataUrl(file, 1200);
        setLiveCoachOn(false);
        onCapturePhoto(dataUrl, file.name.replace(/\.[^.]+$/, '') || 'Uploaded photo');
      } catch (err: unknown) {
        const errorObj = err as { message?: string };
        setUploadError(errorObj?.message || 'Could not load that image file.');
      }
    },
    [onCapturePhoto]
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await processImageFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingFile(false);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      await processImageFile(file);
    } else if (file) {
      setUploadError('Please drop a JPEG, PNG, or WebP photo.');
    }
  };

  const activeModeIndex = useMemo(
    () => Math.max(0, MODES.findIndex((m) => m.id === preferences.shootingMode)),
    [preferences.shootingMode]
  );

  const modeGooeyItems: GooeyNavItem[] = useMemo(
    () =>
      MODES.map((m) => ({
        label: m.shortLabel,
      })),
    []
  );

  const guideControls = useMemo(
    () => [
      {
        id: 'thirds',
        label: 'Thirds',
        fullLabel: 'Rule of thirds',
        active: showThirds,
        toggle: () => setShowThirds((v) => !v),
        icon: <Grid3X3 className="h-3.5 w-3.5" />,
      },
      {
        id: 'golden',
        label: 'Golden',
        fullLabel: 'Golden ratio',
        active: showGolden,
        toggle: () => setShowGolden((v) => !v),
        icon: <Ratio className="h-3.5 w-3.5" />,
      },
      {
        id: 'cross',
        label: 'Cross',
        fullLabel: 'Center cross',
        active: showCenterCross,
        toggle: () => setShowCenterCross((v) => !v),
        icon: <Crosshair className="h-3.5 w-3.5" />,
      },
      {
        id: 'level',
        label: 'Level',
        fullLabel: 'Spirit level',
        active: showSpiritLevel,
        toggle: () => setShowSpiritLevel((v) => !v),
        icon: <Compass className="h-3.5 w-3.5" />,
      },
    ],
    [showThirds, showGolden, showCenterCross, showSpiritLevel]
  );

  const exposureLabel =
    meters?.exposureState === 'too-dark'
      ? 'Underexposed'
      : meters?.exposureState === 'too-bright'
        ? 'Overexposed'
        : 'Balanced';

  const evOffset = useMemo(() => {
    if (!meters) return 0;
    const raw = ((meters.meanLuminance - 128) / 64) * 1.5;
    return Math.max(-2, Math.min(2, Number(raw.toFixed(1))));
  }, [meters]);

  const histogramPath = useMemo(() => {
    const bins = meters?.histogram ?? new Array(24).fill(0.05);
    const pts = bins.map((v, i) => {
      const x = (i / (bins.length - 1)) * 240;
      const y = 52 - Math.max(2, v * 46);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: `M ${pts.join(' L ')}`,
      area: `M 0,52 L ${pts.join(' L ')} L 240,52 Z`,
    };
  }, [meters]);

  const isLevel = rollDeg !== null && Math.abs(rollDeg) <= 1.5;

  const showAmbientRays =
    !preferences.consentGiven ||
    cameraStatus === 'denied' ||
    cameraStatus === 'no-camera' ||
    cameraStatus === 'unsupported' ||
    cameraStatus === 'error';

  const instrumentRailBody = (
    <div className="space-y-4 text-sm text-[#EEF1F4]">
      {/* 1. Optical Exposure & Focus Scope */}
      <SpotlightCard
        spotlightColor="rgba(255, 217, 160, 0.12)"
        className="rounded-xl border border-white/10 bg-[#13181E]/95 p-4"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-sm font-semibold text-[#EEF1F4]">
            Light & focus scope
          </h2>
          <span
            className={`text-xs font-medium tabular-nums ${
              meters?.exposureState === 'too-bright'
                ? 'text-[#E5383B]'
                : meters?.exposureState === 'too-dark'
                  ? 'text-[#FFD9A0]'
                  : 'text-[#8E98A1]'
            }`}
          >
            {meters ? exposureLabel : 'Standby'}
          </span>
        </div>

        {/* Smooth luminance waveform + bars */}
        <div
          className="mt-3 h-20 w-full overflow-hidden rounded-lg bg-[#0A0C0F] p-2.5 ring-1 ring-white/10"
          aria-label="Live luminance histogram"
        >
          <svg viewBox="0 0 240 54" className="h-full w-full" preserveAspectRatio="none">
            <defs>
              <linearGradient id="studioScopeFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFD9A0" stopOpacity={meters ? 0.36 : 0.08} />
                <stop offset="100%" stopColor="#FFD9A0" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <line x1="0" y1="18" x2="240" y2="18" stroke="#EEF1F4" strokeOpacity="0.05" strokeWidth="1" />
            <line x1="0" y1="36" x2="240" y2="36" stroke="#EEF1F4" strokeOpacity="0.05" strokeWidth="1" />
            <line x1="120" y1="0" x2="120" y2="54" stroke="#EEF1F4" strokeOpacity="0.08" strokeDasharray="2 2" strokeWidth="1" />

            <path d={histogramPath.area} fill="url(#studioScopeFill)" />
            <path
              d={histogramPath.line}
              fill="none"
              stroke={
                meters?.exposureState === 'too-bright'
                  ? '#E5383B'
                  : meters?.exposureState === 'too-dark'
                    ? '#FFD9A0'
                    : '#EEF1F4'
              }
              strokeOpacity={meters ? 0.9 : 0.25}
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {(meters?.histogram ?? []).map((val, idx) => {
              const barH = Math.max(1.5, val * 44);
              const isClipped = meters?.exposureState === 'too-bright' && idx > 19;
              const isCrushed = meters?.exposureState === 'too-dark' && idx < 4;
              if (!isClipped && !isCrushed) return null;
              return (
                <rect
                  key={idx}
                  x={idx * 10 + 1}
                  y={52 - barH}
                  width="6"
                  height={barH}
                  rx="1"
                  fill={isClipped ? '#E5383B' : '#FFD9A0'}
                  fillOpacity="0.55"
                />
              );
            })}
          </svg>
        </div>

        {/* EV Balance Scale */}
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] tabular-nums text-[#8E98A1]">
            <span>-2</span>
            <span>-1</span>
            <span className="font-medium text-[#EEF1F4]">
              {meters ? `${evOffset > 0 ? '+' : ''}${evOffset.toFixed(1)} EV` : '0.0 EV'}
            </span>
            <span>+1</span>
            <span>+2</span>
          </div>
          <div className="relative mt-1.5 h-1.5 w-full rounded-full bg-white/10">
            <div className="absolute left-1/2 top-0 h-full w-px bg-white/25" />
            <div
              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-300"
              style={{
                left: `${((evOffset + 2) / 4) * 100}%`,
                backgroundColor:
                  meters?.exposureState === 'too-bright'
                    ? '#E5383B'
                    : meters?.exposureState === 'too-dark'
                      ? '#FFD9A0'
                      : '#EEF1F4',
              }}
            />
          </div>
        </div>

        {/* Clean hairline numeric readouts */}
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 text-xs tabular-nums">
          <div>
            <span className="block text-[11px] text-[#8E98A1]">Luminance</span>
            <span className="font-display mt-0.5 block text-sm font-semibold text-[#EEF1F4]">
              {meters ? `${meters.meanLuminance} / 255` : '—'}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-[#8E98A1]">Edge sharpness</span>
            <span className="font-display mt-0.5 block text-sm font-semibold text-[#EEF1F4]">
              {meters ? `${meters.sharpnessScore}%` : '—'}
            </span>
          </div>
        </div>

        {meters?.backlightWarning && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-[#FFD9A0]/25 bg-[#FFD9A0]/10 px-3 py-2 text-xs text-[#FFD9A0]">
            <Sun className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Strong backlight behind subject — rotate 45° toward the window.</span>
          </div>
        )}
        {meters?.blurWarning && (
          <div className="mt-2 flex items-start gap-2 rounded-lg border border-[#E5383B]/35 bg-[#E5383B]/15 px-3 py-2 text-xs text-[#F7B1B4]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Camera shake detected — tuck elbows in and exhale before pressing shutter.</span>
          </div>
        )}
      </SpotlightCard>

      {/* 2. Viewfinder Reticle & Level Controls */}
      <SpotlightCard
        spotlightColor="rgba(255, 217, 160, 0.1)"
        className="rounded-xl border border-white/10 bg-[#13181E]/95 p-4"
      >
        <div className="mb-2.5 flex items-baseline justify-between">
          <h2 className="font-display text-sm font-semibold text-[#EEF1F4]">Optical guides</h2>
          {showSpiritLevel && (
            <span className="text-xs tabular-nums text-[#FFD9A0]">
              {rollDeg !== null ? `${rollDeg > 0 ? '+' : ''}${rollDeg}°` : '0.0°'}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {guideControls.map((g) => (
            <motion.button
              key={g.id}
              type="button"
              aria-pressed={g.active}
              whileHover={{ y: -1.5 }}
              whileTap={{ scale: 0.97 }}
              onClick={g.toggle}
              className={`flex min-h-[44px] items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                g.active
                  ? 'border-[#FFD9A0]/70 bg-[#FFD9A0]/14 text-[#FFD9A0]'
                  : 'border-white/10 bg-[#0E1114]/70 text-[#B8C1C9] hover:border-white/28 hover:text-[#EEF1F4]'
              }`}
            >
              <span aria-hidden="true">{g.icon}</span>
              <span className="truncate">{g.fullLabel}</span>
            </motion.button>
          ))}
        </div>

        {showSpiritLevel && orientationNeedsPermission && (
          <button
            type="button"
            onClick={requestOrientationAccess}
            className="mt-2.5 min-h-[44px] w-full rounded-lg border border-[#FFD9A0]/40 bg-[#FFD9A0]/10 px-3 py-1.5 text-xs font-medium text-[#FFD9A0] transition-colors hover:bg-[#FFD9A0]/18"
          >
            Enable device tilt sensor
          </button>
        )}
      </SpotlightCard>

      {/* 3. Upload Dropzone & Sample Contact Proofs */}
      <SpotlightCard
        spotlightColor="rgba(229, 56, 59, 0.12)"
        className="rounded-xl border border-white/10 bg-[#13181E]/95 p-4"
      >
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="font-display text-sm font-semibold text-[#EEF1F4]">
            Import or test a proof
          </h2>
          <span className="text-[11px] text-[#8E98A1]">3 contact frames</span>
        </div>

        <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="mb-3.5 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMobileSheetOpen(false);
              fileInputRef.current?.click();
            }}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/22 bg-[#0E1114]/80 px-3 py-2.5 text-xs font-medium text-[#EEF1F4] transition-colors hover:border-[#FFD9A0]/60 hover:bg-[#171D24]"
          >
            <Upload className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
            <span>Upload or drop any photo</span>
          </button>
        </GlareHover>

        {uploadError && <p className="mb-3 text-xs text-[#F7B1B4]">{uploadError}</p>}

        <div className="space-y-2.5">
          {SAMPLE_PHOTOS.map((sample, idx) => (
            <TiltedCard
              key={sample.id}
              imageSrc={sample.url}
              altText={sample.alt}
              containerHeight="92px"
              containerWidth="100%"
              imageHeight="92px"
              imageWidth="100%"
              rotateAmplitude={6}
              scaleOnHover={1.025}
              glare={0.38}
              glareColor="#FFD9A0"
              radius={10}
              shadow={0.4}
              intro={false}
              showTooltip={false}
              onClick={() => {
                setMobileSheetOpen(false);
                onSelectSample(sample);
              }}
              className="w-full"
            >
              <TiltedCardLayer depth={14} className="inset-0">
                <div className="flex h-full w-full flex-col justify-between bg-gradient-to-t from-[#0A0C0F]/92 via-[#0A0C0F]/35 to-transparent p-2.5">
                  <div className="flex items-center justify-between text-[10px] font-medium text-[#FFD9A0]">
                    <span className="tabular-nums">0{idx + 1}A</span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-[#EEF1F4]/80" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display truncate text-xs font-semibold text-[#EEF1F4]">
                      {sample.title}
                    </div>
                    <div className="truncate text-[11px] text-[#B8C1C9]">{sample.mode}</div>
                  </div>
                </div>
              </TiltedCardLayer>
            </TiltedCard>
          ))}
        </div>
      </SpotlightCard>
    </div>
  );

  return (
    <main className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0A0C0F] pb-[58px] text-[#EEF1F4] md:min-h-[calc(100vh-4rem)] md:pb-0 lg:h-[calc(100vh-4rem)] lg:flex-row lg:overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload a photo from your device"
      />

      {/* Primary Optical Viewfinder Column */}
      <section
        aria-label="Camera viewfinder"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col justify-between bg-[#0A0C0F]"
      >
        {isOffline && (
          <div className="z-30 flex items-center gap-2 border-b border-white/10 bg-[#151A20] px-4 py-2 text-xs text-[#FFD9A0]">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Offline — local light meters stay active; reconnect for Live coach or full critique.
            </span>
          </div>
        )}

        {/* Drag-and-drop overlay */}
        <AnimatePresence>
          {isDraggingFile && (
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-none absolute inset-4 z-40 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#FFD9A0] bg-[#0A0C0F]/90 backdrop-blur-md"
            >
              <Upload className="h-8 w-8 text-[#FFD9A0]" aria-hidden="true" />
              <p className="font-display mt-3 text-lg font-semibold text-[#EEF1F4]">
                Drop photo onto the light table
              </p>
              <p className="mt-1 text-xs text-[#8E98A1]">
                Analyzes immediately with {preferences.shootingMode} coaching
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Optical Viewfinder Stage */}
        <div className="relative flex min-h-[54dvh] flex-1 items-center justify-center overflow-hidden bg-[#07090B] lg:min-h-0">
          {/* Ambient Darkroom LightRays when viewfinder is in standby/consent/fallback */}
          {showAmbientRays && (
            <div className="pointer-events-none absolute inset-0 opacity-65">
              <LightRays
                raysOrigin="top-center"
                raysColor="#FFD9A0"
                raysSpeed={0.68}
                lightSpread={0.65}
                rayLength={2.3}
                glow={0.48}
                haze={0.22}
                intensity={0.5}
                opacity={0.72}
                followMouse
                mouseInfluence={0.11}
                cursorShadow={false}
              />
            </div>
          )}

          {/* Shutter click flash feedback */}
          {shutterFlash && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-40 bg-white/35 transition-opacity"
            />
          )}

          {!preferences.consentGiven ? (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 mx-4 my-14 w-full max-w-lg sm:my-10"
            >
              <SpotlightCard
                spotlightColor="rgba(255, 217, 160, 0.14)"
                className="rounded-2xl border border-white/12 bg-[#13181E]/90 px-6 py-8 text-center shadow-[0_32px_90px_-32px_rgba(0,0,0,0.9)] backdrop-blur-md sm:px-9 sm:py-10"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#FFD9A0]/35 bg-[#FFD9A0]/12">
                  <ShieldCheck className="h-5 w-5 text-[#FFD9A0]" aria-hidden="true" />
                </div>

                <SplitText
                  text="Open the camera viewfinder"
                  tag="h1"
                  splitType="words"
                  delay={40}
                  className="font-display mt-5 text-2xl font-bold tracking-[-0.025em] text-[#EEF1F4] sm:text-3xl"
                />

                <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[#9DA7B0]">
                  The lens activates only while you are inside Studio. Frames stay in browser memory
                  and are analyzed only when you press the shutter or enable Live coach.
                </p>

                <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
                  <Magnet padding={28} magnetStrength={4.5} wrapperClassName="w-full sm:w-auto">
                    <ClickSpark sparkColor="#FFD9A0" sparkCount={10} sparkRadius={30} className="w-full sm:w-auto">
                      <StarBorder
                        type="button"
                        onClick={() => onChangePreferences({ consentGiven: true })}
                        color="#FFD9A0"
                        speed="4.4s"
                        className="w-full sm:w-auto"
                        innerClassName="min-h-[48px] w-full bg-[#E5383B] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#D7262E]"
                      >
                        <Camera className="h-4 w-4" aria-hidden="true" />
                        <span>Agree & open camera</span>
                      </StarBorder>
                    </ClickSpark>
                  </Magnet>

                  <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="rounded-lg">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0E1114]/85 px-5 py-2.5 text-sm font-medium text-[#EEF1F4] transition-colors hover:border-white/35 sm:w-auto"
                    >
                      <Upload className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                      <span>Upload photo instead</span>
                    </button>
                  </GlareHover>
                </div>

                <p className="mt-5 text-xs text-[#7D8892]">
                  Or drag and drop an image anywhere on this viewfinder, or pick a proof below.
                </p>
              </SpotlightCard>
            </motion.div>
          ) : cameraStatus === 'denied' ||
            cameraStatus === 'no-camera' ||
            cameraStatus === 'unsupported' ||
            cameraStatus === 'error' ? (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 mx-4 my-14 w-full max-w-md sm:my-10"
            >
              <SpotlightCard
                spotlightColor="rgba(229, 56, 59, 0.15)"
                className="rounded-2xl border border-white/12 bg-[#13181E]/90 px-6 py-8 text-center shadow-[0_32px_90px_-32px_rgba(0,0,0,0.9)] backdrop-blur-md"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/15 bg-[#0E1114]">
                  <Camera className="h-5 w-5 text-[#9AA4AE]" aria-hidden="true" />
                </div>
                <SplitText
                  text={
                    cameraStatus === 'denied'
                      ? 'Camera access is blocked'
                      : cameraStatus === 'no-camera'
                        ? 'No camera detected'
                        : 'Camera unavailable'
                  }
                  tag="h1"
                  splitType="words"
                  delay={38}
                  className="font-display mt-4 text-2xl font-bold text-[#EEF1F4]"
                />
                <p className="mt-2 text-sm leading-relaxed text-[#9DA7B0]">{cameraError}</p>
                <div className="mt-7 flex flex-col items-stretch justify-center gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  {cameraStatus !== 'no-camera' && cameraStatus !== 'unsupported' && (
                    <button
                      type="button"
                      onClick={retryCamera}
                      className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#0E1114] px-4 py-2 text-sm font-semibold text-[#EEF1F4] transition-colors hover:border-white/45"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry camera</span>
                    </button>
                  )}
                  <ClickSpark sparkColor="#FFD9A0" sparkCount={8} sparkRadius={26} className="w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#E5383B] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#D7262E] sm:w-auto"
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                      <span>Upload photo</span>
                    </button>
                  </ClickSpark>
                  <button
                    type="button"
                    onClick={() => setMobileSheetOpen(true)}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#0E1114] px-4 py-2 text-sm font-medium text-[#EEF1F4] hover:border-white/45 lg:hidden"
                  >
                    <Images className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                    <span>Try a proof</span>
                  </button>
                </div>
              </SpotlightCard>
            </motion.div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full w-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />

              {/* Top & bottom cinema vignette scrims for clean HUD legibility */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0A0C0F]/80 via-[#0A0C0F]/28 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0A0C0F]/75 via-[#0A0C0F]/20 to-transparent"
              />

              {cameraStatus === 'requesting' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0A0C0F]/90 text-sm text-[#9DA7B0]">
                  <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-[#FFD9A0]" />
                  <span className="mt-3 font-medium">Opening optical viewfinder…</span>
                </div>
              )}

              {/* Precision Optical Corner Brackets & Framing Guides */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <g stroke="#EEF1F4" strokeOpacity="0.42" strokeWidth="0.24" fill="none">
                  <path d="M 3 8 L 3 3 L 8 3" />
                  <path d="M 92 3 L 97 3 L 97 8" />
                  <path d="M 3 92 L 3 97 L 8 97" />
                  <path d="M 92 97 L 97 97 L 97 92" />
                </g>

                {showThirds && (
                  <g stroke="#EEF1F4" strokeOpacity="0.24" strokeWidth="0.16">
                    <line x1="33.33" y1="0" x2="33.33" y2="100" />
                    <line x1="66.66" y1="0" x2="66.66" y2="100" />
                    <line x1="0" y1="33.33" x2="100" y2="33.33" />
                    <line x1="0" y1="66.66" x2="100" y2="66.66" />
                  </g>
                )}

                {showGolden && (
                  <g stroke="#FFD9A0" strokeOpacity="0.48" strokeWidth="0.2" fill="none">
                    <line x1="38.2" y1="0" x2="38.2" y2="100" />
                    <line x1="61.8" y1="0" x2="61.8" y2="100" />
                    <line x1="0" y1="38.2" x2="100" y2="38.2" />
                    <line x1="0" y1="61.8" x2="100" y2="61.8" />
                    <path d="M 0 100 A 61.8 61.8 0 0 1 61.8 38.2 A 38.2 38.2 0 0 1 100 76.4 A 23.6 23.6 0 0 1 76.4 100" />
                  </g>
                )}

                {showCenterCross && (
                  <g stroke="#FFD9A0" strokeOpacity="0.72" strokeWidth="0.24">
                    <line x1="47.5" y1="50" x2="52.5" y2="50" />
                    <line x1="50" y1="47.5" x2="50" y2="52.5" />
                  </g>
                )}
              </svg>

              {/* Floating Spirit Level Horizon */}
              <AnimatePresence>
                {showSpiritLevel && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.2 }}
                    aria-label={
                      rollDeg !== null ? `Camera tilt ${rollDeg} degrees` : 'Spirit level ready'
                    }
                    className="pointer-events-none absolute inset-x-0 top-1/2 z-10 flex -translate-y-1/2 items-center justify-center"
                  >
                    <div className="flex items-center gap-3 rounded-lg bg-[#0A0C0F]/72 px-3.5 py-1.5 backdrop-blur-sm">
                      <div
                        className={`h-[2px] w-24 transition-transform sm:w-28 ${
                          isLevel ? 'bg-[#FFD9A0]' : 'bg-[#E5383B]'
                        }`}
                        style={{ transform: `rotate(${-(rollDeg ?? 0)}deg)` }}
                      />
                      <span className="text-xs font-semibold tabular-nums text-[#EEF1F4]">
                        {rollDeg !== null ? `${rollDeg > 0 ? '+' : ''}${rollDeg}°` : '0.0°'}
                      </span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Animated Live Coach Grease-Pencil Note */}
              <AnimatePresence mode="wait">
                {liveCoachOn && (liveTip || liveBusy || liveError) && (
                  <motion.div
                    key={liveError || liveTip?.tip || 'loading'}
                    initial={{ opacity: 0, y: 14, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.97 }}
                    transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                    className="pointer-events-none absolute inset-x-3 bottom-4 z-20 flex justify-center sm:inset-x-8 sm:bottom-5"
                  >
                    <div className="max-w-lg rounded-xl border border-[#E5383B]/65 bg-[#0A0C0F]/92 px-4 py-2.5 text-center shadow-2xl backdrop-blur-md sm:px-5 sm:py-3">
                      {liveError ? (
                        <p className="text-xs text-[#F7B1B4]">{liveError}</p>
                      ) : (
                        <>
                          <div className="text-[11px] font-medium text-[#FFD9A0]">
                            Live coach{liveTip?.focusArea ? ` · ${liveTip.focusArea}` : ''}
                          </div>
                          <p className="font-hand mt-0.5 text-lg font-bold leading-snug text-[#EEF1F4] sm:text-2xl">
                            {liveTip?.tip || 'Reading your frame…'}
                          </p>
                        </>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </>
          )}

          {/* Top Floating Optical HUD (clean single-row layout on mobile & desktop) */}
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-2 sm:inset-x-5 sm:top-4">
            {/* Left cluster: Live Coach switch + Voice + Clean unboxed mode readout */}
            <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 sm:gap-2">
              {cameraStatus === 'ready' && (
                <>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={liveCoachOn}
                    disabled={isOffline}
                    onClick={() => setLiveCoachOn((v) => !v)}
                    className={`inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all active:scale-95 disabled:opacity-40 sm:px-3.5 ${
                      liveCoachOn
                        ? 'border-[#FFD9A0] bg-[#FFD9A0] text-[#0E1114] shadow-[0_0_20px_-6px_rgba(255,217,160,0.8)]'
                        : 'border-white/15 bg-[#101419]/85 text-[#EEF1F4] backdrop-blur-md hover:border-white/35'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="sm:hidden">{liveCoachOn ? 'Live on' : 'Live'}</span>
                    <span className="hidden sm:inline">
                      {liveCoachOn ? 'Live coach active' : 'Live coach'}
                    </span>
                  </button>

                  {liveCoachOn && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangePreferences({ voiceTipsEnabled: !preferences.voiceTipsEnabled })
                      }
                      aria-label={
                        preferences.voiceTipsEnabled ? 'Mute spoken tips' : 'Enable spoken tips'
                      }
                      className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-white/15 bg-[#101419]/85 text-[#EEF1F4] backdrop-blur-md transition-colors hover:border-white/35"
                    >
                      {preferences.voiceTipsEnabled ? (
                        <Volume2 className="h-4 w-4 text-[#FFD9A0]" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-[#8E98A1]" />
                      )}
                    </button>
                  )}
                </>
              )}

              <span className="hidden truncate pl-1.5 text-xs font-medium text-[#EEF1F4]/85 drop-shadow sm:inline">
                {preferences.shootingMode} · {preferences.style}
                {cameraStatus === 'ready' ? ` · ${facingMode === 'user' ? 'Front' : 'Rear'}` : ''}
              </span>
            </div>

            {/* Right cluster: Quick Mobile Grid/Level, Desktop Guide Bar, Switch Camera, Inspector Toggle */}
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
              {cameraStatus === 'ready' && (
                <>
                  {/* Quick touch toggles on mobile for Grid & Level */}
                  <button
                    type="button"
                    aria-pressed={showThirds}
                    aria-label="Toggle rule of thirds grid"
                    onClick={() => setShowThirds((v) => !v)}
                    className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border backdrop-blur-md transition-colors md:hidden ${
                      showThirds
                        ? 'border-[#FFD9A0]/60 bg-[#FFD9A0]/18 text-[#FFD9A0]'
                        : 'border-white/15 bg-[#101419]/85 text-[#B8C1C9]'
                    }`}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-pressed={showSpiritLevel}
                    aria-label="Toggle horizon spirit level"
                    onClick={() => setShowSpiritLevel((v) => !v)}
                    className={`flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border backdrop-blur-md transition-colors md:hidden ${
                      showSpiritLevel
                        ? 'border-[#FFD9A0]/60 bg-[#FFD9A0]/18 text-[#FFD9A0]'
                        : 'border-white/15 bg-[#101419]/85 text-[#B8C1C9]'
                    }`}
                  >
                    <Compass className="h-4 w-4" />
                  </button>

                  {/* Full guide toggle group on tablet/desktop */}
                  <div
                    role="group"
                    aria-label="Quick framing guides"
                    className="hidden items-center overflow-hidden rounded-lg border border-white/15 bg-[#101419]/82 backdrop-blur-md md:flex"
                  >
                    {guideControls.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={g.active}
                        title={g.fullLabel}
                        onClick={g.toggle}
                        className={`inline-flex min-h-[38px] items-center gap-1.5 px-2.5 text-xs font-medium transition-colors ${
                          g.active
                            ? 'bg-[#FFD9A0]/18 text-[#FFD9A0]'
                            : 'text-[#B8C1C9] hover:bg-white/5 hover:text-[#EEF1F4]'
                        }`}
                      >
                        <span aria-hidden="true">{g.icon}</span>
                        <span className="hidden xl:inline">{g.label}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {(hasMultipleCameras || cameraStatus === 'ready') && (
                <button
                  type="button"
                  onClick={switchCamera}
                  aria-label="Switch front or rear camera"
                  className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-white/15 bg-[#101419]/85 text-[#EEF1F4] backdrop-blur-md transition-colors hover:border-white/35 active:scale-95"
                >
                  <SwitchCamera className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setInspectorOpen((v) => !v)}
                aria-label={inspectorOpen ? 'Hide optical inspector' : 'Show optical inspector'}
                aria-expanded={inspectorOpen}
                className="hidden min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/15 bg-[#101419]/85 text-[#EEF1F4] backdrop-blur-md transition-colors hover:border-white/35 lg:flex"
              >
                {inspectorOpen ? (
                  <PanelRightClose className="h-4 w-4 text-[#FFD9A0]" />
                ) : (
                  <PanelRightOpen className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Pinned Retake Focus Note */}
          <AnimatePresence>
            {pinnedTips.length > 0 && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="absolute inset-x-3 top-16 z-20 flex justify-center sm:inset-x-6"
              >
                <div className="flex max-w-2xl items-center gap-3 rounded-xl border border-[#FFD9A0]/35 bg-[#101419]/92 px-3.5 py-2 shadow-xl backdrop-blur-md">
                  <div className="min-w-0">
                    <span className="text-[11px] font-semibold text-[#FFD9A0]">Retake focus</span>
                    <p className="font-hand truncate text-base font-bold text-[#EEF1F4]">
                      {pinnedTips.join(' · ')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onClearPinnedTips}
                    aria-label="Dismiss retake checklist"
                    className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[#8E98A1] transition-colors hover:bg-white/10 hover:text-[#EEF1F4]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Anodized Camera Deck */}
        <div className="border-t border-white/10 bg-[#101419]/95 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3">
          {/* Mobile horizontal snap-scroll shooting-mode bar */}
          <div
            role="tablist"
            aria-label="Shooting mode"
            className="no-scrollbar mb-2.5 flex snap-x snap-mandatory items-center gap-1.5 overflow-x-auto pb-0.5 md:hidden"
          >
            {MODES.map((m) => {
              const active = preferences.shootingMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onChangePreferences({ shootingMode: m.id })}
                  className={`relative inline-flex min-h-[40px] shrink-0 snap-start items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#E5383B] text-white'
                      : 'border-white/10 bg-[#151A20] text-[#B8C1C9]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="studio-mobile-mode-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="pointer-events-none absolute inset-0 rounded-[7px] bg-[#E5383B]"
                    />
                  )}
                  <span className="relative z-10" aria-hidden="true">
                    {m.icon}
                  </span>
                  <span className="relative z-10">{m.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-4">
            {/* Left: Desktop React Bits GooeyNav Mode Selector */}
            <div className="hidden items-center overflow-visible md:flex">
              <GooeyNav
                items={modeGooeyItems}
                activeIndex={activeModeIndex}
                onChange={(idx) => {
                  const chosen = MODES[idx];
                  if (chosen) onChangePreferences({ shootingMode: chosen.id });
                }}
                theme="dark"
                color="#E5383B"
                activeTextColor="#FFFFFF"
                colors={['#E5383B', '#FFD9A0']}
                size="sm"
                frame
                ariaLabel="Shooting mode selector"
              />
            </div>

            {/* Mobile left upload shortcut */}
            <div className="flex items-center justify-start md:hidden">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-white/15 bg-[#151A20] px-3.5 text-xs font-semibold text-[#EEF1F4] active:scale-95"
                aria-label="Upload photo from library"
              >
                <Upload className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                <span>Upload</span>
              </button>
            </div>

            {/* Center: Machined Concentric Mechanical Shutter Button */}
            <div className="flex items-center justify-center">
              <Magnet padding={34} magnetStrength={4} disabled={cameraStatus !== 'ready'}>
                <ClickSpark sparkColor="#E5383B" sparkRadius={42} sparkCount={12}>
                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready'}
                    onClick={handleShutter}
                    aria-label="Capture photo and analyze"
                    className="group relative flex h-[66px] w-[66px] items-center justify-center rounded-full border-2 border-[#EEF1F4]/90 bg-[#0A0C0F] p-1.5 shadow-[0_0_0_4px_rgba(255,255,255,0.06)] transition-transform active:scale-92 disabled:cursor-not-allowed disabled:opacity-35 sm:h-[68px] sm:w-[68px]"
                  >
                    <span className="h-full w-full rounded-full bg-[#E5383B] shadow-[inset_0_2px_4px_rgba(255,255,255,0.28)] transition-colors group-hover:bg-[#F04447]" />
                  </button>
                </ClickSpark>
              </Magnet>
            </div>

            {/* Right: Mobile Scope sheet button + Desktop Upload & inline telemetry */}
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setMobileSheetOpen((v) => !v)}
                aria-expanded={mobileSheetOpen}
                className="inline-flex min-h-[46px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-[#151A20] px-3.5 text-xs font-semibold text-[#EEF1F4] active:scale-95 lg:hidden"
              >
                <span>Scope</span>
                {mobileSheetOpen ? (
                  <ChevronDown className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                )}
              </button>

              <div className="hidden items-center justify-end gap-4 lg:flex">
                {!inspectorOpen && meters && (
                  <div className="hidden items-center gap-3 text-xs tabular-nums text-[#8E98A1] xl:flex">
                    <span>{exposureLabel}</span>
                    <span>Luma {meters.meanLuminance}</span>
                    <span>Sharp {meters.sharpnessScore}%</span>
                  </div>
                )}

                <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="rounded-lg">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-[#151A20] px-4 py-2 text-xs font-semibold text-[#EEF1F4] transition-colors hover:border-[#FFD9A0]/55 hover:text-[#FFD9A0]"
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    <span>Upload photo</span>
                  </button>
                </GlareHover>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collapsible Animated Desktop Optical Inspector Rail */}
      <AnimatePresence initial={false}>
        {inspectorOpen && (
          <motion.aside
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 24 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            aria-label="Light scope, optical guides, and sample proofs"
            className="hidden w-[348px] shrink-0 overflow-y-auto border-l border-white/10 bg-[#0E1114] p-4 lg:block"
          >
            {instrumentRailBody}
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Animated Mobile Bottom Sheet with Scrim & Grab Handle */}
      <AnimatePresence>
        {mobileSheetOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setMobileSheetOpen(false)}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-3xl border-t border-white/15 bg-[#0E1114] px-4 pb-8 pt-3 shadow-[0_-24px_70px_rgba(0,0,0,0.85)] lg:hidden"
              role="region"
              aria-label="Light scope and sample proofs"
            >
              {/* Centered grab handle */}
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/25"
              />
              <div className="mb-4 flex items-center justify-between">
                <span className="font-display text-base font-semibold text-[#EEF1F4]">
                  Light scope & proofs
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close light scope sheet"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#8E98A1] hover:bg-white/10 hover:text-[#EEF1F4]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              {instrumentRailBody}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
};

export default StudioScreen;
