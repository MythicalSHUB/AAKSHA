import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Camera,
  Check,
  MoveHorizontal,
  RefreshCw,
} from 'lucide-react';
import { LightRays } from '../components/reactbits/LightRays';
import SplitText from '../components/reactbits/SplitText';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import GlareHover from '../components/reactbits/GlareHover';
import Magnet from '../components/reactbits/Magnet';
import ClickSpark from '../components/reactbits/ClickSpark';
import StarBorder from '../components/reactbits/StarBorder';
import ScrollVelocity from '../components/reactbits/ScrollVelocity';
import CountUp from '../components/reactbits/CountUp';
import ScrollSection, { KineticBar } from '../components/ScrollSection';
import { comparePhotos } from '../lib/gemini';
import type { CompareAnalysisResult, SessionPhoto, UserPreferences } from '../types';

interface CompareScreenProps {
  photos: SessionPhoto[];
  preferences: UserPreferences;
  onGoToStudio: () => void;
}

export const CompareScreen: React.FC<CompareScreenProps> = ({
  photos,
  preferences,
  onGoToStudio,
}) => {
  const [beforeId, setBeforeId] = useState<string>(() =>
    photos.length >= 2 ? photos[photos.length - 2].id : ''
  );
  const [afterId, setAfterId] = useState<string>(() =>
    photos.length >= 2 ? photos[photos.length - 1].id : ''
  );
  const [splitPct, setSplitPct] = useState<number>(50);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [result, setResult] = useState<CompareAnalysisResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  useEffect(() => {
    if (photos.length >= 2) {
      const hasBefore = photos.some((p) => p.id === beforeId);
      const hasAfter = photos.some((p) => p.id === afterId);
      if (!hasBefore || !hasAfter || beforeId === afterId) {
        setBeforeId(photos[photos.length - 2].id);
        setAfterId(photos[photos.length - 1].id);
      }
    }
  }, [afterId, beforeId, photos]);

  const beforePhoto = photos.find((p) => p.id === beforeId) || null;
  const afterPhoto = photos.find((p) => p.id === afterId) || null;

  const runCompare = async () => {
    if (!beforePhoto || !afterPhoto) return;
    setLoading(true);
    setError('');
    try {
      const comparison = await comparePhotos(beforePhoto.dataUrl, afterPhoto.dataUrl, preferences);
      setResult(comparison);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg || 'Could not compare these two frames.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!beforePhoto || !afterPhoto) return;
    setResult(null);
    runCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beforePhoto?.id, afterPhoto?.id]);

  const updateSplitFromClientX = (clientX: number) => {
    const box = sliderBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  /* ========================================================================= */
  /* EMPTY STATE: Kinetic Darkroom Split-Loupe Preview                         */
  /* ========================================================================= */
  if (photos.length < 2 || !beforePhoto || !afterPhoto) {
    return (
      <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[520px] opacity-60">
          <LightRays
            raysOrigin="top-center"
            raysColor="#FFD9A0"
            raysSpeed={0.7}
            lightSpread={0.62}
            rayLength={2.3}
            glow={0.45}
            haze={0.2}
            intensity={0.5}
            opacity={0.7}
            followMouse
            mouseInfluence={0.11}
            cursorShadow={false}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6 md:pb-16 lg:pt-16">
          <ScrollSection y={22}>
            <SpotlightCard
              spotlightColor="rgba(229, 56, 59, 0.14)"
              className="rounded-2xl border border-white/10 bg-[#13181E]/92 p-5 shadow-[0_32px_90px_-32px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-12"
            >
              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <p className="text-xs font-medium text-[#FFD9A0]">
                    Side-by-side loupe · {photos.length} of 2 frames ready
                  </p>
                  <SplitText
                    text="Compare original and retake side by side"
                    tag="h1"
                    splitType="words"
                    delay={42}
                    className="font-display mt-2 text-3xl font-bold leading-tight tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl"
                  />
                  <p className="mt-4 max-w-[52ch] text-sm leading-relaxed text-[#9AA4AE] sm:text-base">
                    Capture or upload at least two frames in this session — like your first shot and
                    a retake after applying AAKSHA&apos;s marks — to glide the optical divider and
                    measure exactly what improved.
                  </p>

                  <div className="mt-8 flex flex-wrap items-center gap-4">
                    <Magnet padding={36} magnetStrength={4}>
                      <ClickSpark sparkColor="#FFD9A0" sparkCount={10} sparkRadius={32}>
                        <StarBorder
                          type="button"
                          onClick={onGoToStudio}
                          color="#FFD9A0"
                          speed="4.5s"
                          innerClassName="min-h-[48px] bg-[#C92428] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE1E22]"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Open Studio to shoot</span>
                        </StarBorder>
                      </ClickSpark>
                    </Magnet>
                  </div>
                </div>

                {/* Live animated optical divider schematic */}
                <div className="lg:col-span-5">
                  <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/12 bg-[#0A0D10] p-4">
                    <div className="flex h-full w-full items-center justify-center rounded-lg bg-gradient-to-br from-[#1B222B] via-[#12161B] to-[#0A0D10]">
                      <div className="grid h-full w-full grid-cols-2 divide-x divide-white/8">
                        <div className="flex flex-col justify-between p-3 text-[11px] text-[#8E98A1]">
                          <span>Original</span>
                          <span className="font-display text-lg font-bold tabular-nums text-[#A8B2BC]">
                            6/10
                          </span>
                        </div>
                        <div className="flex flex-col justify-between bg-[#FFD9A0]/[0.05] p-3 text-right text-[11px] text-[#FFD9A0]">
                          <span>Retake</span>
                          <span className="font-display text-lg font-bold tabular-nums text-[#FFD9A0]">
                            9/10
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Gliding optical wipe bar */}
                    <motion.div
                      aria-hidden="true"
                      animate={{ left: ['28%', '72%', '28%'] }}
                      transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-4 w-0.5 -translate-x-1/2 bg-[#E5383B] shadow-[0_0_16px_rgba(229,56,59,0.9)]"
                    >
                      <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#E5383B] bg-[#0E1114] text-white shadow-lg">
                        <MoveHorizontal className="h-4 w-4" />
                      </div>
                    </motion.div>
                  </div>
                </div>
              </div>
            </SpotlightCard>
          </ScrollSection>

          <div className="mt-14 border-y border-white/8 py-2 opacity-75">
            <ScrollVelocity
              texts={['Original vs retake · Measure light shift · Track framing progress ·']}
              velocity={32}
              className="font-display text-2xl font-bold tracking-[-0.02em] text-white/20 sm:text-3xl"
            />
          </div>
        </div>
      </main>
    );
  }

  const scoreDelta = result ? result.afterScore - result.beforeScore : 0;

  /* ========================================================================= */
  /* ACTIVE COMPARISON: Darkroom Optical Split Loupe                           */
  /* ========================================================================= */
  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-55">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={0.65}
          lightSpread={0.68}
          rayLength={2.1}
          glow={0.42}
          haze={0.2}
          intensity={0.45}
          opacity={0.65}
          followMouse
          mouseInfluence={0.09}
          cursorShadow={false}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl space-y-5 px-4 pb-24 pt-5 sm:space-y-6 sm:px-6 md:pb-16 lg:pt-8">
        <ScrollSection y={16}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:flex-wrap sm:items-end">
            <div>
              <p className="text-xs font-medium text-[#FFD9A0]">Optical split loupe</p>
              <SplitText
                text="Before & after comparison"
                tag="h1"
                splitType="words"
                delay={36}
                className="font-display mt-1 text-2xl font-bold tracking-[-0.025em] text-[#EEF1F4] sm:text-3xl"
              />
              <p className="mt-1.5 text-sm text-[#9AA4AE]">
                Drag the crimson divider across the print to inspect shifts in light, framing, and
                horizon level.
              </p>
            </div>

            {photos.length > 2 && (
              <div className="grid w-full grid-cols-1 gap-2.5 text-xs sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-3">
                <label className="flex items-center justify-between gap-2 text-[#9AA4AE] sm:justify-start">
                  <span className="shrink-0">Original</span>
                  <select
                    value={beforeId}
                    onChange={(e) => setBeforeId(e.target.value)}
                    className="min-h-[44px] flex-1 rounded-lg border border-white/15 bg-[#13181E] px-3 text-sm font-medium text-[#EEF1F4] focus:border-[#FFD9A0]/60 focus:outline-none sm:flex-none"
                  >
                    {photos.map((p, idx) => (
                      <option key={p.id} value={p.id}>
                        0{idx + 1}A — {p.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center justify-between gap-2 text-[#9AA4AE] sm:justify-start">
                  <span className="shrink-0">Retake</span>
                  <select
                    value={afterId}
                    onChange={(e) => setAfterId(e.target.value)}
                    className="min-h-[44px] flex-1 rounded-lg border border-white/15 bg-[#13181E] px-3 text-sm font-medium text-[#EEF1F4] focus:border-[#FFD9A0]/60 focus:outline-none sm:flex-none"
                  >
                    {photos.map((p, idx) => (
                      <option key={p.id} value={p.id}>
                        0{idx + 1}A — {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </div>
        </ScrollSection>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Interactive Loupe Frame (7 cols) */}
          <ScrollSection y={22} className="lg:sticky lg:top-20 lg:col-span-7">
            <SpotlightCard
              spotlightColor="rgba(255, 217, 160, 0.1)"
              className="rounded-xl border border-white/10 bg-[#13181E]/95 p-3.5 shadow-[0_28px_80px_-28px_rgba(0,0,0,0.85)] sm:p-4"
            >
              <div className="mb-3 flex items-center justify-between text-xs tabular-nums text-[#9AA4AE]">
                <span className="truncate font-semibold text-[#EEF1F4]">
                  {beforePhoto.label} <span className="text-[#FFD9A0]">→</span> {afterPhoto.label}
                </span>
                <span>Split {Math.round(splitPct)}%</span>
              </div>

              <div
                ref={sliderBoxRef}
                onPointerDown={(e) => {
                  draggingRef.current = true;
                  setIsDragging(true);
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateSplitFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (draggingRef.current) updateSplitFromClientX(e.clientX);
                }}
                onPointerUp={() => {
                  draggingRef.current = false;
                  setIsDragging(false);
                }}
                onPointerCancel={() => {
                  draggingRef.current = false;
                  setIsDragging(false);
                }}
                className="relative aspect-[4/3] w-full cursor-ew-resize select-none overflow-hidden rounded-lg bg-[#0A0D10] ring-1 ring-white/10 touch-none"
              >
                <img
                  src={afterPhoto.dataUrl}
                  alt={`Retake: ${afterPhoto.label}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-contain"
                />

                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={beforePhoto.dataUrl}
                    alt={`Original: ${beforePhoto.label}`}
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="h-full w-full object-contain"
                  />
                </div>

                {/* Crimson Optical Wipe Divider */}
                <div
                  style={{ left: `${splitPct}%` }}
                  className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#E5383B] shadow-[0_0_18px_rgba(229,56,59,0.9)]"
                >
                  <motion.div
                    role="slider"
                    tabIndex={0}
                    aria-label="Before and after comparison divider"
                    aria-valuemin={4}
                    aria-valuemax={96}
                    aria-valuenow={Math.round(splitPct)}
                    animate={{ scale: isDragging ? 1.14 : 1 }}
                    whileHover={{ scale: 1.08 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(4, p - 4));
                      if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(96, p + 4));
                    }}
                    className="pointer-events-auto absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#E5383B] bg-[#0E1114]/95 text-white shadow-[0_8px_24px_rgba(0,0,0,0.75)] backdrop-blur-md"
                  >
                    <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
                  </motion.div>
                </div>

                <span className="pointer-events-none absolute left-3 top-3 rounded-md border border-white/15 bg-[#0A0D10]/82 px-2.5 py-1 text-xs font-semibold text-[#EEF1F4] backdrop-blur-md">
                  Original
                </span>
                <span className="pointer-events-none absolute right-3 top-3 rounded-md border border-[#FFD9A0]/35 bg-[#0A0D10]/82 px-2.5 py-1 text-xs font-semibold text-[#FFD9A0] backdrop-blur-md">
                  Retake
                </span>
              </div>

              {/* Quick Loupe Snap Controls */}
              <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                <div className="grid w-full grid-cols-3 gap-1.5 sm:flex sm:w-auto sm:items-center" role="group" aria-label="Quick split positions">
                  {[
                    { label: 'Original', pct: 92 },
                    { label: '50 / 50', pct: 50 },
                    { label: 'Retake', pct: 8 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setSplitPct(preset.pct)}
                      className="min-h-[42px] rounded-lg border border-white/12 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#D8E0E8] transition-colors hover:border-white/30 hover:bg-white/[0.1] hover:text-white sm:min-h-[36px]"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <span className="hidden text-[11px] text-[#8E98A1] sm:inline">
                  Use arrow keys or drag across frame
                </span>
              </div>
            </SpotlightCard>
          </ScrollSection>

          {/* Right Progression Breakdown (5 cols) */}
          <div className="space-y-5 lg:col-span-5">
            {loading && (
              <ScrollSection y={16}>
                <SpotlightCard
                  spotlightColor="rgba(255, 217, 160, 0.14)"
                  className="rounded-xl border border-white/10 bg-[#13181E] p-6"
                >
                  <ShinyText
                    dark
                    text="Comparing both frames…"
                    className="font-display text-lg font-bold"
                  />
                  <p className="mt-2 text-sm text-[#9AA4AE]">
                    Checking shifts in light direction, framing balance, horizon level, and camera
                    height.
                  </p>
                  <div className="mt-5 space-y-3 border-t border-white/10 pt-4" aria-hidden="true">
                    <div className="h-2.5 w-3/4 animate-pulse rounded bg-white/10" />
                    <div className="h-2.5 w-5/6 animate-pulse rounded bg-white/10" />
                    <div className="h-2.5 w-2/3 animate-pulse rounded bg-white/10" />
                  </div>
                </SpotlightCard>
              </ScrollSection>
            )}

            {!loading && error && (
              <ScrollSection y={16}>
                <SpotlightCard
                  spotlightColor="rgba(229, 56, 59, 0.18)"
                  className="rounded-xl border border-[#E5383B]/45 bg-[#13181E] p-6"
                >
                  <div className="flex items-start gap-3">
                    <AlertCircle
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B6E]"
                      aria-hidden="true"
                    />
                    <div>
                      <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                        Comparison failed
                      </h2>
                      <p className="mt-1 text-sm text-[#9AA4AE]">{error}</p>
                      <button
                        type="button"
                        onClick={runCompare}
                        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#C92428] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#AE1E22]"
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>Retry comparison</span>
                      </button>
                    </div>
                  </div>
                </SpotlightCard>
              </ScrollSection>
            )}

            {!loading && result && (
              <>
                <ScrollSection y={22}>
                  <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="rounded-xl">
                    <SpotlightCard
                      spotlightColor="rgba(255, 217, 160, 0.14)"
                      className="rounded-xl border border-white/12 bg-[#13181E]/95 p-6"
                    >
                      <div className="flex items-baseline justify-between gap-3 border-b border-white/10 pb-4">
                        <div>
                          <span className="block text-xs font-medium text-[#9AA4AE]">
                            Technique progression
                          </span>
                          <span className="mt-0.5 block text-xs font-semibold tabular-nums text-[#FFD9A0]">
                            {scoreDelta > 0
                              ? `+${scoreDelta} point improvement`
                              : scoreDelta < 0
                                ? `${scoreDelta} point shift`
                                : 'Matched score'}
                          </span>
                        </div>
                        <div className="font-display flex items-baseline gap-2 text-2xl font-bold tabular-nums text-[#EEF1F4]">
                          <span className="text-[#9AA4AE]">
                            <CountUp to={result.beforeScore} />
                            /10
                          </span>
                          <ArrowRight className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                          <span className="text-[#FF6B6E]">
                            <CountUp to={result.afterScore} delay={0.12} />
                            /10
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px] tabular-nums text-[#9AA4AE]">
                            <span>Original</span>
                            <span>{result.beforeScore}/10</span>
                          </div>
                          <KineticBar
                            percent={result.beforeScore * 10}
                            barClassName="bg-white/45"
                          />
                        </div>
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px] tabular-nums text-[#FFD9A0]">
                            <span>Retake</span>
                            <span>{result.afterScore}/10</span>
                          </div>
                          <KineticBar
                            percent={result.afterScore * 10}
                            barClassName="bg-gradient-to-r from-[#E5383B] to-[#FFD9A0]"
                            delay={0.15}
                          />
                        </div>
                      </div>

                      <p className="mt-5 text-sm leading-relaxed text-[#D8E0E8]">
                        {result.summary}
                      </p>
                    </SpotlightCard>
                  </GlareHover>
                </ScrollSection>

                <ScrollSection y={24} delay={0.06}>
                  <SpotlightCard
                    spotlightColor="rgba(52, 211, 153, 0.14)"
                    className="rounded-xl border border-white/10 bg-[#13181E]/95 p-6"
                  >
                    <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                      What improved
                    </h2>
                    <ul className="mt-3.5 space-y-2.5 text-sm text-[#D8E0E8]">
                      {result.improvements.map((item, idx) => (
                        <motion.li
                          key={idx}
                          whileHover={{ x: 4 }}
                          transition={{ duration: 0.16 }}
                          className="flex items-start gap-2.5"
                        >
                          <Check
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#6EE7B7]"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </SpotlightCard>
                </ScrollSection>

                <ScrollSection y={24} delay={0.1}>
                  <SpotlightCard
                    spotlightColor="rgba(229, 56, 59, 0.16)"
                    className="rounded-xl border border-white/10 bg-[#13181E]/95 p-6"
                  >
                    <h2 className="font-display text-sm font-bold text-[#FFD9A0]">
                      One next thing to try
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#EEF1F4]">
                      {result.nextTry}
                    </p>

                    <div className="mt-5 border-t border-white/10 pt-5">
                      <ClickSpark sparkColor="#FFD9A0" sparkCount={9} sparkRadius={28} className="w-full">
                        <button
                          type="button"
                          onClick={onGoToStudio}
                          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#C92428] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(201,36,40,0.7)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#AE1E22]"
                        >
                          <Camera className="h-4 w-4" aria-hidden="true" />
                          <span>Shoot another retake</span>
                        </button>
                      </ClickSpark>
                    </div>
                  </SpotlightCard>
                </ScrollSection>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default CompareScreen;
