import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Grid3X3,
  Images,
  Package,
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
import Dock, { type DockItemData } from '../components/reactbits/Dock';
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
  { id: 'Portrait', shortLabel: 'Portrait', icon: <User className="h-4 w-4" /> },
  { id: 'Group', shortLabel: 'Group', icon: <Users className="h-4 w-4" /> },
  { id: 'Selfie', shortLabel: 'Selfie', icon: <Smile className="h-4 w-4" /> },
  { id: 'Food', shortLabel: 'Food', icon: <Utensils className="h-4 w-4" /> },
  { id: 'Product', shortLabel: 'Product', icon: <Package className="h-4 w-4" /> },
  { id: 'Travel/Landscape', shortLabel: 'Travel', icon: <Compass className="h-4 w-4" /> },
  { id: 'Street', shortLabel: 'Street', icon: <Building2 className="h-4 w-4" /> },
];

function speakTip(text: string, language: UserPreferences['language']) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = language === 'Hindi' ? 'hi-IN' : language === 'Marathi' ? 'mr-IN' : 'en-US';
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  } catch {
    // Speech synthesis unavailable in this environment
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
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  // Viewfinder overlay toggles
  const [showThirds, setShowThirds] = useState(true);
  const [showGolden, setShowGolden] = useState(false);
  const [showCenterCross, setShowCenterCross] = useState(false);
  const [showSpiritLevel, setShowSpiritLevel] = useState(false);
  const [rollDeg, setRollDeg] = useState<number | null>(null);
  const [orientationNeedsPermission, setOrientationNeedsPermission] = useState(false);

  // On-device meters computed every 500ms
  const [meters, setMeters] = useState<LiveMeters | null>(null);

  // Live coach (4s interval, stops when toggled off or tab hidden)
  const [liveCoachOn, setLiveCoachOn] = useState(false);
  const [liveTip, setLiveTip] = useState<LiveCoachTip | null>(null);
  const [liveError, setLiveError] = useState<string>('');
  const [liveBusy, setLiveBusy] = useState(false);
  const lastTipRef = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);

  // Sample drawer & mobile bottom sheet
  const [showSamples, setShowSamples] = useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  useEffect(() => {
    onCameraActiveChange(cameraStatus === 'ready');
    return () => onCameraActiveChange(false);
  }, [cameraStatus, onCameraActiveChange]);

  useEffect(() => {
    onLiveCoachActiveChange(liveCoachOn);
    return () => onLiveCoachActiveChange(false);
  }, [liveCoachOn, onLiveCoachActiveChange]);

  // Network online/offline listener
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

  // DeviceOrientation spirit level listener
  useEffect(() => {
    if (!showSpiritLevel || typeof window === 'undefined') {
      setRollDeg(null);
      return;
    }

    const DOE = window.DeviceOrientationEvent as any;
    if (DOE && typeof DOE.requestPermission === 'function') {
      setOrientationNeedsPermission(true);
    }

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma === 'number') {
        const clamped = Math.max(-45, Math.min(45, e.gamma));
        setRollDeg(Number(clamped.toFixed(1)));
      }
    };

    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, [showSpiritLevel]);

  const requestOrientationAccess = async () => {
    const DOE = window.DeviceOrientationEvent as any;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const state = await DOE.requestPermission();
        if (state === 'granted') {
          setOrientationNeedsPermission(false);
        }
      } catch {
        setOrientationNeedsPermission(false);
      }
    }
  };

  // Live coach 4-second polling with strict stop on toggle-off, unmount, or document.hidden
  useEffect(() => {
    if (!liveCoachOn || cameraStatus !== 'ready') {
      abortRef.current?.abort();
      abortRef.current = null;
      setLiveBusy(false);
      return;
    }

    let cancelled = false;
    let timerId: number | null = null;

    const runTick = async () => {
      if (cancelled || document.hidden || !videoRef.current) return;
      const frame = captureVideoFrame(videoRef.current, 512, 0.72, facingMode === 'user');
      if (!frame) return;

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLiveBusy(true);
      setLiveError('');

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
      } catch (err: any) {
        if (err?.name === 'AbortError' || cancelled) return;
        setLiveError(err?.message || 'Live coach paused due to a network error.');
      } finally {
        if (!cancelled) setLiveBusy(false);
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
    timerId = window.setInterval(runTick, 4000);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (timerId !== null) window.clearInterval(timerId);
      abortRef.current?.abort();
      abortRef.current = null;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [cameraStatus, facingMode, liveCoachOn, preferences, videoRef]);

  const handleShutter = useCallback(() => {
    if (cameraStatus !== 'ready' || !videoRef.current) return;
    setLiveCoachOn(false);
    const captured = captureVideoFrame(videoRef.current, 1400, 0.88, facingMode === 'user');
    if (captured) {
      onCapturePhoto(captured, `${preferences.shootingMode} capture`);
    }
  }, [cameraStatus, facingMode, onCapturePhoto, preferences.shootingMode, videoRef]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadError('');
    try {
      const dataUrl = await fileToDataUrl(file, 1400);
      setLiveCoachOn(false);
      onCapturePhoto(dataUrl, file.name.replace(/\.[^.]+$/, '') || 'Uploaded photo');
    } catch (err: any) {
      setUploadError(err?.message || 'Could not load that image file.');
    }
  };

  const dockItems: DockItemData[] = useMemo(
    () =>
      MODES.map((m) => ({
        id: m.id,
        icon: m.icon,
        label: m.id,
        active: preferences.shootingMode === m.id,
        onClick: () => onChangePreferences({ shootingMode: m.id }),
      })),
    [onChangePreferences, preferences.shootingMode]
  );

  const exposureLabel =
    meters?.exposureState === 'too-dark'
      ? 'Too dark'
      : meters?.exposureState === 'too-bright'
        ? 'Too bright'
        : 'Balanced';

  const isLevel = rollDeg !== null && Math.abs(rollDeg) <= 1.5;

  const coachingPanelBody = (
    <div className="space-y-5 text-sm text-[#E9EEF2]">
      {/* Live Coach toggle */}
      <div className="rounded-md border border-[#8E98A1]/30 bg-[#262C33] p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Radio
                className={`h-4 w-4 ${liveCoachOn ? 'text-[#E3A43A]' : 'text-[#8E98A1]'}`}
                aria-hidden="true"
              />
              <span className="font-display text-sm font-semibold text-white">Live coach</span>
              {liveCoachOn && (
                <span className="text-xs font-semibold text-[#E3A43A]">
                  · Active (4s)
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-[#A7B1BA]">
              Sends a 512px frame every 4 seconds for short viewfinder notes. Stops when off or tab is hidden.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={liveCoachOn}
            disabled={cameraStatus !== 'ready' || isOffline}
            onClick={() => setLiveCoachOn((v) => !v)}
            className={`relative inline-flex min-h-[44px] min-w-[64px] shrink-0 items-center justify-center rounded-md border px-3 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
              liveCoachOn
                ? 'border-[#E3A43A] bg-[#E3A43A] text-[#1C2126]'
                : 'border-[#8E98A1]/50 bg-[#1C2126] text-[#E9EEF2] hover:border-white'
            }`}
          >
            {liveCoachOn ? 'On' : 'Off'}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#8E98A1]/20 pt-3">
          <span className="text-xs text-[#A7B1BA]">Spoken tips ({preferences.language})</span>
          <button
            type="button"
            onClick={() => onChangePreferences({ voiceTipsEnabled: !preferences.voiceTipsEnabled })}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#8E98A1]/35 px-2.5 py-1 text-xs font-medium text-[#E9EEF2] hover:border-white"
          >
            {preferences.voiceTipsEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#E3A43A]" aria-hidden="true" />
                <span>Voice on</span>
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-[#8E98A1]" aria-hidden="true" />
                <span>Voice off</span>
              </>
            )}
          </button>
        </div>

        {liveError && <p className="mt-2 text-xs text-[#F28B82]">{liveError}</p>}
      </div>

      {/* On-device live meters (zero network) */}
      <div className="rounded-md border border-[#8E98A1]/30 bg-[#262C33] p-4">
        <div className="flex items-center justify-between">
          <span className="font-display text-sm font-semibold text-white">On-device meters</span>
          <span className="text-xs text-[#A7B1BA] tabular-nums">
            {meters ? exposureLabel : 'Waiting for camera'}
          </span>
        </div>

        {/* Mini luminance histogram */}
        <div className="mt-3 h-14 w-full rounded bg-[#1C2126] p-1.5" aria-label="Live luminance histogram">
          <svg viewBox="0 0 240 44" className="h-full w-full" preserveAspectRatio="none">
            {(meters?.histogram ?? new Array(24).fill(0.08)).map((val, idx) => {
              const barH = Math.max(2, val * 40);
              return (
                <rect
                  key={idx}
                  x={idx * 10 + 1}
                  y={42 - barH}
                  width="7.5"
                  height={barH}
                  rx="1"
                  fill={
                    meters?.exposureState === 'too-bright' && idx > 19
                      ? '#D7262E'
                      : meters?.exposureState === 'too-dark' && idx < 4
                        ? '#E3A43A'
                        : '#8E98A1'
                  }
                />
              );
            })}
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A7B1BA] tabular-nums">
          <span>Luminance {meters ? `${meters.meanLuminance}/255` : '—'}</span>
          <span aria-hidden="true">·</span>
          <span>Sharpness {meters ? `${meters.sharpnessScore}%` : '—'}</span>
        </div>

        {/* Local warning callouts (icon + text, never color alone) */}
        {meters?.backlightWarning && (
          <div className="mt-3 flex items-start gap-2 rounded bg-[#1C2126] px-3 py-2 text-xs text-[#E3A43A]">
            <Sun className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Strong backlight detected — turn subject toward the brighter side.</span>
          </div>
        )}
        {meters?.blurWarning && (
          <div className="mt-2 flex items-start gap-2 rounded bg-[#1C2126] px-3 py-2 text-xs text-[#F28B82]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Frame looks soft or shaky — tuck elbows in and hold steady.</span>
          </div>
        )}
      </div>

      {/* Viewfinder framing guides */}
      <div>
        <span className="mb-2 block text-xs font-medium text-[#A7B1BA]">Viewfinder guides</span>
        <div className="grid grid-cols-2 gap-2">
          {[
            { label: 'Rule of thirds', active: showThirds, toggle: () => setShowThirds((v) => !v), icon: <Grid3X3 className="h-4 w-4" /> },
            { label: 'Golden ratio', active: showGolden, toggle: () => setShowGolden((v) => !v), icon: <Ratio className="h-4 w-4" /> },
            { label: 'Center cross', active: showCenterCross, toggle: () => setShowCenterCross((v) => !v), icon: <Crosshair className="h-4 w-4" /> },
            { label: 'Spirit level', active: showSpiritLevel, toggle: () => setShowSpiritLevel((v) => !v), icon: <Compass className="h-4 w-4" /> },
          ].map((g) => (
            <button
              key={g.label}
              type="button"
              aria-pressed={g.active}
              onClick={g.toggle}
              className={`flex min-h-[44px] items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                g.active
                  ? 'border-[#E9EEF2] bg-[#E9EEF2] text-[#1C2126]'
                  : 'border-[#8E98A1]/35 bg-[#262C33] text-[#E9EEF2] hover:border-[#8E98A1]'
              }`}
            >
              <span aria-hidden="true">{g.icon}</span>
              <span className="truncate">{g.label}</span>
            </button>
          ))}
        </div>
        {showSpiritLevel && orientationNeedsPermission && (
          <button
            type="button"
            onClick={requestOrientationAccess}
            className="mt-2 min-h-[44px] w-full rounded-md border border-[#8E98A1]/50 px-3 py-2 text-xs font-medium text-[#E9EEF2] hover:border-white"
          >
            Enable phone tilt sensor
          </button>
        )}
      </div>

      {/* Upload photo & Sample shots */}
      <div className="space-y-2 border-t border-[#8E98A1]/25 pt-4">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#8E98A1]/45 bg-[#262C33] px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-white"
          >
            <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Upload photo</span>
          </button>
          <button
            type="button"
            aria-expanded={showSamples}
            onClick={() => setShowSamples((v) => !v)}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-[#8E98A1]/45 bg-[#262C33] px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-white"
          >
            <Images className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Sample photo</span>
          </button>
        </div>

        {uploadError && <p className="text-xs text-[#F28B82]">{uploadError}</p>}

        {showSamples && (
          <div className="space-y-2 pt-2">
            {SAMPLE_PHOTOS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSelectSample(sample)}
                className="flex min-h-[56px] w-full items-center gap-3 rounded-md border border-[#8E98A1]/35 bg-[#1C2126] p-2 text-left transition-colors hover:border-[#D7262E]"
              >
                <img
                  src={sample.url}
                  alt={sample.alt}
                  referrerPolicy="no-referrer"
                  className="h-11 w-14 shrink-0 rounded-sm object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-white">
                    {sample.title}
                  </span>
                  <span className="block truncate text-[11px] text-[#A7B1BA]">
                    {sample.mode} · {sample.subtitle}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <main className="flex min-h-[calc(100vh-3.5rem)] flex-col bg-[#1C2126] text-[#F5F8FA] lg:flex-row">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
        aria-label="Upload a photo from your device"
      />

      {/* Left / Main: Full-bleed graphite viewfinder */}
      <section
        aria-label="Camera viewfinder"
        className="relative flex flex-1 flex-col justify-between bg-[#14181C]"
      >
        {/* Offline banner */}
        {isOffline && (
          <div className="z-20 flex items-center gap-2 border-b border-[#8E98A1]/30 bg-[#262C33] px-4 py-2 text-xs text-[#E3A43A]">
            <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>You are offline. Local exposure meters still work; reconnect to analyze or use Live coach.</span>
          </div>
        )}

        {/* Pinned retake tips from Analysis */}
        {pinnedTips.length > 0 && (
          <div className="z-20 flex items-start justify-between gap-3 border-b border-[#8E98A1]/25 bg-[#1C2126]/95 px-4 py-2.5">
            <div className="space-y-0.5">
              <span className="text-xs font-semibold text-[#E3A43A]">Retake checklist</span>
              <p className="font-hand text-sm font-bold text-[#F5F8FA] sm:text-base">
                {pinnedTips.join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearPinnedTips}
              aria-label="Dismiss retake checklist"
              className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded text-[#A7B1BA] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Viewfinder stage */}
        <div className="relative flex flex-1 items-center justify-center overflow-hidden min-h-[54vh] lg:min-h-0">
          {!preferences.consentGiven ? (
            <div className="mx-auto max-w-md px-6 py-10 text-center">
              <ShieldCheck className="mx-auto h-9 w-9 text-[#8E98A1]" aria-hidden="true" />
              <h1 className="font-display mt-3 text-xl font-semibold text-white">
                Agree before opening the camera
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#A7B1BA]">
                Your camera runs only on this screen. Photos stay in browser memory and are sent to Gemini only when you capture or turn on Live coach.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onChangePreferences({ consentGiven: true })}
                  className="min-h-[44px] rounded-md bg-[#D7262E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE1F26]"
                >
                  Agree & open camera
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[44px] rounded-md border border-[#8E98A1]/50 px-4 py-2.5 text-sm font-semibold text-[#E9EEF2] hover:border-white"
                >
                  Upload photo instead
                </button>
              </div>
            </div>
          ) : cameraStatus === 'denied' || cameraStatus === 'no-camera' || cameraStatus === 'unsupported' || cameraStatus === 'error' ? (
            <div className="mx-auto max-w-md px-6 py-10 text-center">
              <Camera className="mx-auto h-9 w-9 text-[#8E98A1]" aria-hidden="true" />
              <h1 className="font-display mt-3 text-xl font-semibold text-white">
                {cameraStatus === 'denied'
                  ? 'Camera access is blocked'
                  : cameraStatus === 'no-camera'
                    ? 'No camera found on this device'
                    : 'Camera unavailable'}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#A7B1BA]">{cameraError}</p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                {cameraStatus !== 'no-camera' && cameraStatus !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={retryCamera}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#8E98A1]/60 px-4 py-2 text-sm font-semibold text-white hover:border-white"
                  >
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Retry camera</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-5 py-2 text-sm font-semibold text-white hover:bg-[#BE1F26]"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>Upload photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowSamples(true);
                    setMobileSheetOpen(true);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#8E98A1]/60 px-4 py-2 text-sm font-semibold text-white hover:border-white"
                >
                  <Images className="h-4 w-4" aria-hidden="true" />
                  <span>Try with a sample photo</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                className={`h-full max-h-[74vh] w-full object-cover ${
                  facingMode === 'user' ? 'scale-x-[-1]' : ''
                }`}
              />

              {cameraStatus === 'requesting' && (
                <div className="absolute inset-0 flex items-center justify-center bg-[#1C2126]/85 text-sm text-[#A7B1BA]">
                  Opening camera viewfinder…
                </div>
              )}

              {/* Framing overlays SVG */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {showThirds && (
                  <g stroke="#F5F8FA" strokeOpacity="0.34" strokeWidth="0.22">
                    <line x1="33.33" y1="0" x2="33.33" y2="100" />
                    <line x1="66.66" y1="0" x2="66.66" y2="100" />
                    <line x1="0" y1="33.33" x2="100" y2="33.33" />
                    <line x1="0" y1="66.66" x2="100" y2="66.66" />
                  </g>
                )}

                {showGolden && (
                  <g stroke="#E3A43A" strokeOpacity="0.45" strokeWidth="0.24" fill="none">
                    <line x1="38.2" y1="0" x2="38.2" y2="100" />
                    <line x1="61.8" y1="0" x2="61.8" y2="100" />
                    <line x1="0" y1="38.2" x2="100" y2="38.2" />
                    <line x1="0" y1="61.8" x2="100" y2="61.8" />
                    <path d="M 0 100 A 61.8 61.8 0 0 1 61.8 38.2 A 38.2 38.2 0 0 1 100 76.4 A 23.6 23.6 0 0 1 76.4 100" />
                  </g>
                )}

                {showCenterCross && (
                  <g stroke="#F5F8FA" strokeOpacity="0.65" strokeWidth="0.28">
                    <line x1="47" y1="50" x2="53" y2="50" />
                    <line x1="50" y1="47" x2="50" y2="53" />
                  </g>
                )}
              </svg>

              {/* Spirit level bar */}
              {showSpiritLevel && (
                <div
                  aria-label={rollDeg !== null ? `Camera tilt ${rollDeg} degrees` : 'Spirit level ready'}
                  className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 items-center justify-center"
                >
                  <div className="flex items-center gap-2 rounded bg-[#1C2126]/65 px-3 py-1">
                    <div
                      className={`h-0.5 w-24 transition-transform ${
                        isLevel ? 'bg-[#F5F8FA]' : 'bg-[#D7262E]'
                      }`}
                      style={{ transform: `rotate(${-(rollDeg ?? 0)}deg)` }}
                    />
                    <span className="text-xs font-semibold tabular-nums text-[#F5F8FA]">
                      {rollDeg !== null ? `${rollDeg > 0 ? '+' : ''}${rollDeg}°` : '0.0°'}
                    </span>
                  </div>
                </div>
              )}

              {/* Live coach red grease-pencil note overlay */}
              {liveCoachOn && (liveTip || liveBusy) && (
                <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center sm:inset-x-6">
                  <div className="max-w-md rounded-sm border border-[#D7262E] bg-[#1C2126]/90 px-4 py-2.5 text-center">
                    <div className="mb-0.5 flex items-center justify-center gap-2 text-[11px] font-semibold text-[#E3A43A]">
                      <span>Live coach</span>
                      {liveTip?.focusArea && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{liveTip.focusArea}</span>
                        </>
                      )}
                    </div>
                    <p className="font-hand text-lg font-bold leading-snug text-[#F5F8FA]">
                      {liveTip?.tip || 'Reading your frame…'}
                    </p>
                  </div>
                </div>
              )}

              {/* Top-left subtle mode indicator + switch camera button */}
              <div className="absolute left-3 top-3 flex items-center gap-2 text-xs text-[#F5F8FA]">
                <span className="rounded bg-[#1C2126]/75 px-2.5 py-1 font-medium">
                  {preferences.shootingMode} · {preferences.style}
                </span>
                {liveCoachOn && (
                  <span className="rounded bg-[#E3A43A] px-2.5 py-1 font-semibold text-[#1C2126]">
                    Live coach on
                  </span>
                )}
              </div>

              {(hasMultipleCameras || cameraStatus === 'ready') && (
                <button
                  type="button"
                  onClick={switchCamera}
                  aria-label="Switch front or rear camera"
                  className="absolute right-3 top-3 flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[#8E98A1]/40 bg-[#1C2126]/80 text-white transition-colors hover:border-white"
                >
                  <SwitchCamera className="h-5 w-5" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Bottom viewfinder deck: Mode switcher (Dock on desktop, scrolling segmented control on mobile) + Shutter */}
        <div className="border-t border-[#8E98A1]/25 bg-[#1C2126] px-4 py-3 sm:px-6">
          {/* Mobile horizontal scrolling segmented control */}
          <div
            role="tablist"
            aria-label="Shooting mode"
            className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-1 md:hidden"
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
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#D7262E] bg-[#D7262E] text-white'
                      : 'border-[#8E98A1]/35 bg-[#262C33] text-[#E9EEF2]'
                  }`}
                >
                  <span aria-hidden="true">{m.icon}</span>
                  <span>{m.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-4">
            {/* Desktop Dock mode switcher */}
            <div className="hidden md:block">
              <Dock items={dockItems} />
            </div>

            {/* Mobile: quick Upload trigger on left of shutter */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md border border-[#8E98A1]/40 bg-[#262C33] text-[#E9EEF2] md:hidden"
              aria-label="Upload photo from library"
            >
              <Upload className="h-5 w-5" />
            </button>

            {/* Primary Shutter button with Magnet + ClickSpark in grease-pencil red */}
            <div className="flex items-center justify-center">
              <Magnet padding={36} magnetStrength={4} disabled={cameraStatus !== 'ready'}>
                <ClickSpark sparkColor="#D7262E" sparkRadius={36} sparkCount={10}>
                  <button
                    type="button"
                    disabled={cameraStatus !== 'ready'}
                    onClick={handleShutter}
                    aria-label="Capture photo and analyze"
                    className="group flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#F5F8FA] bg-[#1C2126] p-1 transition-transform active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="h-full w-full rounded-full bg-[#D7262E] transition-colors group-hover:bg-[#E0353D]" />
                  </button>
                </ClickSpark>
              </Magnet>
            </div>

            {/* Mobile bottom-sheet toggle button on right of shutter */}
            <button
              type="button"
              onClick={() => setMobileSheetOpen((v) => !v)}
              aria-expanded={mobileSheetOpen}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-[#8E98A1]/40 bg-[#262C33] px-3 text-xs font-semibold text-white lg:hidden"
            >
              <span>Controls</span>
              {mobileSheetOpen ? (
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronUp className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Desktop spacer/hint */}
            <div className="hidden text-right text-xs text-[#A7B1BA] md:block">
              <span className="block font-medium text-[#E9EEF2]">Press shutter to analyze</span>
              <span>or upload / pick a sample</span>
            </div>
          </div>
        </div>
      </section>

      {/* Desktop right-side coaching panel */}
      <aside
        aria-label="Studio meters and coaching controls"
        className="hidden w-[360px] shrink-0 overflow-y-auto border-l border-[#8E98A1]/25 bg-[#1C2126] p-5 lg:block"
      >
        {coachingPanelBody}
      </aside>

      {/* Mobile bottom sheet */}
      {mobileSheetOpen && (
        <div
          className="fixed inset-x-0 bottom-0 z-40 max-h-[72vh] overflow-y-auto rounded-t-2xl border-t border-[#8E98A1]/40 bg-[#1C2126] p-5 shadow-2xl lg:hidden"
          role="region"
          aria-label="Studio controls sheet"
        >
          <div className="mb-4 flex items-center justify-between">
            <span className="font-display text-base font-semibold text-white">Studio controls</span>
            <button
              type="button"
              onClick={() => setMobileSheetOpen(false)}
              aria-label="Close studio controls"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#A7B1BA] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          {coachingPanelBody}
        </div>
      )}
    </main>
  );
};

export default StudioScreen;
