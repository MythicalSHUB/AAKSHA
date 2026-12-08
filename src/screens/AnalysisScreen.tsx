import React, { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  Columns2,
  Crosshair,
  Eye,
  EyeOff,
  Frame,
  Images,
  MessageSquare,
  PenTool,
  RefreshCw,
  Send,
  Sun,
  UserCheck,
} from 'lucide-react';
import { LightRays } from '../components/reactbits/LightRays';
import SplitText from '../components/reactbits/SplitText';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import GlareHover from '../components/reactbits/GlareHover';
import TiltedCard from '../components/reactbits/TiltedCard';
import GooeyNav from '../components/reactbits/GooeyNav';
import Magnet from '../components/reactbits/Magnet';
import ClickSpark from '../components/reactbits/ClickSpark';
import StarBorder from '../components/reactbits/StarBorder';
import ScrollVelocity from '../components/reactbits/ScrollVelocity';
import CountUp from '../components/reactbits/CountUp';
import ScrollSection, { KineticBar } from '../components/ScrollSection';
import GreasePencilOverlay from '../components/GreasePencilOverlay';
import { SAMPLE_PHOTOS, type SamplePhotoAsset } from '../lib/samples';
import type { HighlightMarkCategory, SessionPhoto } from '../types';

interface AnalysisScreenProps {
  photos: SessionPhoto[];
  activePhoto: SessionPhoto | null;
  isAnalyzing: boolean;
  analysisError: string;
  onSelectPhoto: (id: string) => void;
  onRetryAnalysis: (photo: SessionPhoto) => void;
  onRetakeWithTips: (tips: string[]) => void;
  onAskFollowUp: (photo: SessionPhoto, question: string) => Promise<void>;
  onGoToStudio: () => void;
  onGoToCompare: () => void;
  onSelectSample: (sample: SamplePhotoAsset) => void;
}

const QUICK_FOLLOWUPS = [
  'How should I crop this?',
  'Where should I stand for better light?',
  'What is one quick pose tweak?',
];

function scoreTone(score: number): { bar: string; label: string; text: string } {
  if (score >= 8) {
    return { bar: 'bg-[#34D399]', label: 'Strong', text: 'text-[#6EE7B7]' };
  }
  if (score >= 6) {
    return { bar: 'bg-[#FFD9A0]', label: 'Good', text: 'text-[#FFD9A0]' };
  }
  return { bar: 'bg-[#E5383B]', label: 'Needs fix', text: 'text-[#FF7B7E]' };
}

export const AnalysisScreen: React.FC<AnalysisScreenProps> = ({
  photos,
  activePhoto,
  isAnalyzing,
  analysisError,
  onSelectPhoto,
  onRetryAnalysis,
  onRetakeWithTips,
  onAskFollowUp,
  onGoToStudio,
  onGoToCompare,
  onSelectSample,
}) => {
  const [highlight, setHighlight] = useState<HighlightMarkCategory>('all');
  const [showMarks, setShowMarks] = useState(true);
  const [questionInput, setQuestionInput] = useState('');
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [followUpError, setFollowUpError] = useState('');
  const [elapsedSec, setElapsedSec] = useState<number>(0);

  // Elapsed timer while analyzing so processing feels transparent and responsive
  useEffect(() => {
    if (!isAnalyzing) {
      setElapsedSec(0);
      return;
    }
    const start = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Number(((Date.now() - start) / 1000).toFixed(1)));
    }, 100);
    return () => window.clearInterval(id);
  }, [isAnalyzing]);

  const toggleHighlight = (cat: HighlightMarkCategory) => {
    setShowMarks(true);
    setHighlight((prev) => (prev === cat ? 'all' : cat));
  };

  const sendQuestion = async (q: string) => {
    if (!activePhoto || !q.trim() || followUpBusy) return;
    setFollowUpBusy(true);
    setFollowUpError('');
    try {
      await onAskFollowUp(activePhoto, q.trim());
      setQuestionInput('');
    } catch (err: unknown) {
      const errorObj = err as { message?: string };
      setFollowUpError(errorObj?.message || 'Could not answer your question right now.');
    } finally {
      setFollowUpBusy(false);
    }
  };

  const handleFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(questionInput);
  };

  /* ========================================================================= */
  /* EMPTY STATE: Darkroom Light Table with Ambient LightRays & Tilted Proofs  */
  /* ========================================================================= */
  if (!activePhoto) {
    return (
      <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[560px] opacity-65">
          <LightRays
            raysOrigin="top-center"
            raysColor="#FFD9A0"
            raysSpeed={0.75}
            lightSpread={0.62}
            rayLength={2.4}
            glow={0.48}
            haze={0.22}
            intensity={0.55}
            opacity={0.75}
            followMouse
            mouseInfluence={0.12}
            cursorShadow={false}
          />
        </div>

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-8 sm:px-6 md:pb-16 lg:pt-16">
          <ScrollSection y={22}>
            <SpotlightCard
              spotlightColor="rgba(255, 217, 160, 0.14)"
              className="rounded-2xl border border-white/10 bg-[#13181E]/90 px-5 py-9 text-center shadow-[0_32px_90px_-32px_rgba(0,0,0,0.9)] backdrop-blur-md sm:px-10 sm:py-14"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5383B]/40 bg-[#E5383B]/15 text-[#FF6B6E]">
                <PenTool className="h-5 w-5" aria-hidden="true" />
              </div>

              <p className="mt-5 text-xs font-medium text-[#FFD9A0]">
                Darkroom critique · Frame inspection
              </p>

              <SplitText
                text="Place a photo on the light table"
                tag="h1"
                splitType="words"
                delay={45}
                className="font-display mx-auto mt-2 max-w-2xl text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl"
              />

              <p className="mx-auto mt-4 max-w-[54ch] text-sm leading-relaxed text-[#9AA4AE] sm:text-base">
                Shoot a frame in Studio, upload one from your device, or pick any contact proof
                below to inspect lighting rays, suggested crop brackets, and plain-language fixes.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
                <Magnet padding={40} magnetStrength={4}>
                  <ClickSpark sparkColor="#FFD9A0" sparkCount={10} sparkRadius={34}>
                    <StarBorder
                      type="button"
                      onClick={onGoToStudio}
                      color="#FFD9A0"
                      speed="4.5s"
                      innerClassName="min-h-[48px] bg-[#C92428] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE1E22]"
                    >
                      <Camera className="h-4 w-4" aria-hidden="true" />
                      <span>Open camera</span>
                    </StarBorder>
                  </ClickSpark>
                </Magnet>
              </div>
            </SpotlightCard>
          </ScrollSection>

          <ScrollSection delay={0.1} className="mt-14">
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#9AA4AE]">Instant test negatives</p>
                <h2 className="font-display mt-1 text-2xl font-bold tracking-[-0.02em] text-[#EEF1F4]">
                  Inspect a sample contact proof
                </h2>
              </div>
              <span className="text-xs text-[#9AA4AE]">
                Click any frame to draw full coaching marks
              </span>
            </div>

            <div className="grid gap-6 sm:grid-cols-3">
              {SAMPLE_PHOTOS.map((sample, idx) => (
                <ScrollSection key={sample.id} delay={0.08 * idx} y={28}>
                  <div className="group flex flex-col">
                    <div className="mb-2.5 flex items-center justify-between text-xs tabular-nums text-[#9AA4AE]">
                      <span className="font-semibold text-[#FFD9A0]">0{idx + 1}A</span>
                      <span>{sample.mode}</span>
                    </div>
                    <TiltedCard
                      imageSrc={sample.url}
                      altText={sample.alt}
                      captionText={`Inspect ${sample.title}`}
                      containerHeight="240px"
                      containerWidth="100%"
                      imageHeight="240px"
                      imageWidth="100%"
                      rotateAmplitude={11}
                      scaleOnHover={1.03}
                      glare={0.55}
                      glareColor="#FFD9A0"
                      radius={12}
                      intro
                      introDelay={idx * 90}
                      onClick={() => onSelectSample(sample)}
                      displayOverlayContent
                      overlayContent={
                        <div className="flex h-full w-full flex-col justify-end bg-gradient-to-t from-black/85 via-black/25 to-transparent p-4">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-base font-bold text-white">
                              {sample.title}
                            </span>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </span>
                          </div>
                        </div>
                      }
                    />
                  </div>
                </ScrollSection>
              ))}
            </div>
          </ScrollSection>

          <div className="mt-16 border-y border-white/8 py-2 opacity-75">
            <ScrollVelocity
              texts={['Light direction · Suggested crop · Horizon level · Natural pose ·']}
              velocity={34}
              className="font-display text-2xl font-bold tracking-[-0.02em] text-white/25 sm:text-3xl"
            />
          </div>
        </div>
      </main>
    );
  }

  /* ========================================================================= */
  /* ACTIVE PHOTO ANALYSIS: Kinetic Darkroom Critique                          */
  /* ========================================================================= */
  const analysis = activePhoto.analysis;
  const activeIdx = Math.max(0, photos.findIndex((p) => p.id === activePhoto.id));

  const overallScore = analysis
    ? Math.round(
        (analysis.lighting.score +
          analysis.composition.score +
          analysis.camera.score +
          (analysis.pose.applicable ? analysis.pose.score : 0)) /
          (analysis.pose.applicable ? 4 : 3)
      )
    : null;

  const overallVerdict =
    overallScore === null
      ? ''
      : overallScore >= 8
        ? 'Strong frame — minor polish'
        : overallScore >= 6
          ? 'Good shot — a few quick tweaks'
          : 'Fix the #1 mark first';

  const handleRetake = () => {
    if (!analysis) {
      onRetakeWithTips([]);
      return;
    }
    const tips = [
      analysis.topFix,
      analysis.lighting.fixes[0],
      analysis.composition.fixes[0],
    ].filter((t): t is string => Boolean(t));
    onRetakeWithTips(tips.slice(0, 2));
  };

  const layerButtons: { id: HighlightMarkCategory; label: string }[] = analysis
    ? [
        { id: 'all', label: 'All marks' },
        { id: 'lighting', label: 'Light' },
        { id: 'composition', label: 'Framing' },
        { id: 'camera', label: 'Horizon & angle' },
        ...(analysis.pose.applicable ? [{ id: 'pose' as HighlightMarkCategory, label: 'Pose' }] : []),
      ]
    : [];

  const activeLayerIndex = Math.max(
    0,
    layerButtons.findIndex((b) => b.id === highlight)
  );

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
      {/* Subtle darkroom tungsten shaft echoing the homepage */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-55">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={0.65}
          lightSpread={0.7}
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
        {/* Session contact-sheet filmstrip */}
        {photos.length > 1 && (
          <ScrollSection y={14}>
            <div
              className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-1"
              aria-label="Session frames"
            >
              {photos.map((p, idx) => {
                const selected = p.id === activePhoto.id;
                return (
                  <motion.button
                    key={p.id}
                    type="button"
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      onSelectPhoto(p.id);
                      setHighlight('all');
                    }}
                    className={`flex min-h-[50px] shrink-0 items-center gap-2.5 rounded-lg border px-2.5 py-1.5 text-left transition-colors ${
                      selected
                        ? 'border-[#E5383B] bg-[#181E26] shadow-[0_0_24px_-8px_rgba(229,56,59,0.75)]'
                        : 'border-white/10 bg-[#13181E]/85 hover:border-white/30'
                    }`}
                  >
                    <img
                      src={p.dataUrl}
                      alt={p.label}
                      referrerPolicy="no-referrer"
                      className="h-9 w-11 rounded-[3px] object-cover ring-1 ring-white/10"
                    />
                    <span className="pr-1">
                      <span
                        className={`block text-xs font-semibold tabular-nums ${
                          selected ? 'text-[#FFD9A0]' : 'text-[#EEF1F4]'
                        }`}
                      >
                        0{idx + 1}A
                      </span>
                      <span className="block max-w-[110px] truncate text-[11px] text-[#9AA4AE]">
                        {p.mode}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </ScrollSection>
        )}

        {/* #1 Priority Fix Top Banner */}
        {analysis && !isAnalyzing && (
          <ScrollSection y={18}>
            <GlareHover
              glareColor="#FFD9A0"
              glareOpacity={0.14}
              transitionDuration={720}
              className="rounded-xl"
            >
              <SpotlightCard
                spotlightColor="rgba(229, 56, 59, 0.16)"
                className="rounded-xl border border-white/12 bg-[#13181E]/92 px-5 py-5 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.85)] backdrop-blur-md sm:px-7"
              >
                <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-4">
                    <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E5383B]/40 bg-[#E5383B]/15 text-[#FF6B6E]">
                      <PenTool className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium tabular-nums text-[#9AA4AE]">
                        <span className="text-[#FFD9A0]">Priority fix</span>
                        <span aria-hidden="true"> · </span>
                        <span>{analysis.scene.type}</span>
                        {overallScore !== null && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-[#EEF1F4]">
                              <CountUp to={overallScore} />
                              /10 — {overallVerdict}
                            </span>
                          </>
                        )}
                      </p>
                      <SplitText
                        key={activePhoto.id}
                        text={analysis.topFix}
                        tag="h1"
                        splitType="words"
                        delay={30}
                        duration={0.48}
                        className="font-display mt-1 text-xl font-bold leading-snug tracking-[-0.02em] text-[#EEF1F4] sm:text-2xl"
                      />
                    </div>
                  </div>

                  <div className="flex w-full shrink-0 flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                    <Magnet padding={30} magnetStrength={4.5} wrapperClassName="w-full sm:w-auto">
                      <ClickSpark sparkColor="#FFD9A0" sparkCount={9} sparkRadius={28} className="w-full sm:w-auto">
                        <button
                          type="button"
                          onClick={handleRetake}
                          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#C92428] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_-10px_rgba(201,36,40,0.75)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#AE1E22] sm:w-auto"
                        >
                          <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Retake with tips</span>
                        </button>
                      </ClickSpark>
                    </Magnet>

                    {photos.length >= 2 && (
                      <button
                        type="button"
                        onClick={onGoToCompare}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-[#EEF1F4] transition-all duration-150 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/[0.09] sm:w-auto"
                      >
                        <Columns2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Compare</span>
                      </button>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            </GlareHover>
          </ScrollSection>
        )}

        {/* Main 2-Column Darkroom Contact Sheet Layout */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Sticky Illuminated Contact Print Mount (7 cols) */}
          <ScrollSection y={20} className="lg:sticky lg:top-20 lg:col-span-7">
            <SpotlightCard
              spotlightColor="rgba(255, 217, 160, 0.1)"
              className="rounded-xl border border-white/10 bg-[#13181E]/95 p-3.5 shadow-[0_28px_80px_-28px_rgba(0,0,0,0.85)] sm:p-4"
            >
              {/* Contact print header */}
              <div className="mb-3 flex items-center justify-between text-xs tabular-nums text-[#9AA4AE]">
                <span className="font-semibold text-[#EEF1F4]">
                  Frame <span className="text-[#FFD9A0]">0{activeIdx + 1}A</span> · {activePhoto.label}
                </span>
                <span>{activePhoto.mode}</span>
              </div>

              {analysis && !isAnalyzing ? (
                <GreasePencilOverlay
                  imageUrl={activePhoto.dataUrl}
                  imageAlt={activePhoto.label}
                  analysis={analysis}
                  highlight={highlight}
                  showMarks={showMarks}
                  onSelectCategory={(cat) => {
                    setShowMarks(true);
                    setHighlight(cat);
                  }}
                />
              ) : (
                <div className="relative flex items-center justify-center overflow-hidden rounded-lg bg-[#0A0D10] p-2 sm:p-4">
                  <div className="relative inline-block max-w-full overflow-hidden rounded-[3px] leading-none ring-1 ring-white/10">
                    <img
                      src={activePhoto.dataUrl}
                      alt={activePhoto.label}
                      referrerPolicy="no-referrer"
                      className="block h-auto max-h-[62vh] w-auto max-w-full"
                    />
                    {isAnalyzing && (
                      <>
                        <div className="pointer-events-none absolute inset-0 border border-[#E5383B]/70" />
                        <motion.div
                          aria-hidden="true"
                          initial={{ y: '-10%' }}
                          animate={{ y: '110%' }}
                          transition={{
                            duration: 2.1,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-[#E5383B]/35 to-transparent"
                        />
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Interactive GooeyNav Layer Toolbar + Plain-English Visual Key */}
              {analysis && !isAnalyzing ? (
                <div className="mt-3.5 space-y-3 border-t border-white/10 pt-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="no-scrollbar max-w-full overflow-x-auto">
                      <GooeyNav
                        ariaLabel="Overlay focus filter"
                        items={layerButtons.map((b) => ({ label: b.label }))}
                        activeIndex={showMarks ? activeLayerIndex : -1}
                        onChange={(idx) => {
                          const target = layerButtons[idx];
                          if (!target) return;
                          setShowMarks(true);
                          setHighlight(target.id);
                        }}
                        theme="dark"
                        color="#E5383B"
                        activeTextColor="#FFFFFF"
                        colors={['#E5383B', '#FFD9A0']}
                        size="sm"
                        frame={true}
                        particleCount={10}
                        spread={40}
                        animationTime={460}
                        gooeyness={0.48}
                        hoverEffect={true}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowMarks((v) => !v)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-[#EEF1F4] transition-colors hover:border-white/35 hover:bg-white/[0.1]"
                    >
                      {showMarks ? (
                        <>
                          <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Hide marks</span>
                        </>
                      ) : (
                        <>
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Show marks</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Color-coded legend so every mark is immediately self-explanatory */}
                  {showMarks && (
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-lg bg-[#0E1114]/75 px-3 py-2 text-[11px] text-[#9AA4AE]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full bg-[#FFD9A0]"
                            aria-hidden="true"
                          />
                          <span>Gold arrow = light direction</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full bg-[#E5383B]"
                            aria-hidden="true"
                          />
                          <span>Red frame = subject & crop</span>
                        </span>
                        {Math.abs(analysis.composition.horizonTiltDeg) >= 1.5 && (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-0.5 w-3 border-t-2 border-dashed border-white/80"
                              aria-hidden="true"
                            />
                            <span>Dashed line = level</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[#7D8892]">Click any tag on the photo to inspect</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-3.5 flex items-center justify-between gap-3">
                  <div className="light-table-ruler h-2 flex-1 opacity-30" aria-hidden="true" />
                  <span className="text-xs tabular-nums text-[#9AA4AE]">
                    {isAnalyzing ? `Inspecting · ${elapsedSec.toFixed(1)}s` : 'Ready'}
                  </span>
                </div>
              )}
            </SpotlightCard>
          </ScrollSection>

          {/* Right Column: Scroll-Triggered Darkroom Critique Chapters (5 cols) */}
          <div className="space-y-5 lg:col-span-5">
            {/* Fast transparent loading state with dark ShinyText */}
            {isAnalyzing && (
              <ScrollSection y={16}>
                <SpotlightCard
                  spotlightColor="rgba(255, 217, 160, 0.14)"
                  className="rounded-xl border border-white/10 bg-[#13181E] p-6"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <ShinyText
                      dark
                      text="Reading the light and framing…"
                      className="font-display text-lg font-bold"
                    />
                    <span className="text-xs font-medium tabular-nums text-[#FFD9A0]">
                      {elapsedSec.toFixed(1)}s
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#9AA4AE]">
                    Mapping subject placement, horizon tilt, light direction, and camera height for
                    your {activePhoto.mode.toLowerCase()} shot.
                  </p>
                  <div className="mt-5 space-y-3 border-t border-white/10 pt-4" aria-hidden="true">
                    <div className="h-2.5 w-3/4 animate-pulse rounded bg-white/10" />
                    <div className="h-2.5 w-5/6 animate-pulse rounded bg-white/10" />
                    <div className="h-2.5 w-2/3 animate-pulse rounded bg-white/10" />
                  </div>
                </SpotlightCard>
              </ScrollSection>
            )}

            {/* Error state with clear retry */}
            {!isAnalyzing && analysisError && (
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
                        Could not finish analyzing this photo
                      </h2>
                      <p className="mt-1 text-sm text-[#9AA4AE]">{analysisError}</p>
                      <button
                        type="button"
                        onClick={() => onRetryAnalysis(activePhoto)}
                        className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#C92428] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#AE1E22]"
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>Retry analysis</span>
                      </button>
                    </div>
                  </div>
                </SpotlightCard>
              </ScrollSection>
            )}

            {/* Loaded Editorial Critique Chapters */}
            {!isAnalyzing && analysis && (
              <>
                {analysis.confidence === 'low' && (
                  <ScrollSection y={16}>
                    <div className="flex items-start gap-3 rounded-xl border border-[#FFD9A0]/40 bg-[#FFD9A0]/8 p-4 text-sm">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD9A0]"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold text-[#EEF1F4]">Low image clarity</span>
                        <p className="mt-0.5 text-[#C6CED6]">
                          {analysis.unclearReason ||
                            'This frame is dim or soft — add more light or steady your hands before retaking.'}
                        </p>
                      </div>
                    </div>
                  </ScrollSection>
                )}

                {/* Chapter 00: Scene Summary & Interactive Score Grid */}
                <ScrollSection y={22}>
                  <SpotlightCard
                    spotlightColor="rgba(255, 217, 160, 0.12)"
                    className="rounded-xl border border-white/10 bg-[#13181E]/95 p-5"
                  >
                    <p className="text-sm leading-relaxed text-[#D8E0E8]">
                      {analysis.scene.summary}
                    </p>

                    <div
                      className={`mt-4 grid gap-2.5 border-t border-white/10 pt-4 ${
                        analysis.pose.applicable ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                      }`}
                    >
                      {[
                        {
                          id: 'lighting' as HighlightMarkCategory,
                          label: 'Light',
                          score: analysis.lighting.score,
                        },
                        {
                          id: 'composition' as HighlightMarkCategory,
                          label: 'Framing',
                          score: analysis.composition.score,
                        },
                        {
                          id: 'camera' as HighlightMarkCategory,
                          label: 'Camera',
                          score: analysis.camera.score,
                        },
                        ...(analysis.pose.applicable
                          ? [
                              {
                                id: 'pose' as HighlightMarkCategory,
                                label: 'Pose',
                                score: analysis.pose.score,
                              },
                            ]
                          : []),
                      ].map((item, idx) => {
                        const tone = scoreTone(item.score);
                        const isSelected = highlight === item.id;
                        return (
                          <motion.button
                            key={item.id}
                            type="button"
                            whileHover={{ y: -3 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => toggleHighlight(item.id)}
                            className={`rounded-lg border p-3 text-left transition-colors ${
                              isSelected
                                ? 'border-[#E5383B] bg-[#E5383B]/12'
                                : 'border-white/10 bg-[#0E1114]/70 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-baseline justify-between gap-1">
                              <span className="text-xs font-semibold text-[#9AA4AE]">
                                {item.label}
                              </span>
                              <span className={`text-[10px] font-semibold ${tone.text}`}>
                                {tone.label}
                              </span>
                            </div>
                            <div className="font-display mt-1.5 text-xl font-bold leading-none tabular-nums text-[#EEF1F4]">
                              <CountUp to={item.score} delay={idx * 0.06} />
                              <span className="text-xs font-normal text-[#7D8892]">/10</span>
                            </div>
                            <div className="mt-2.5">
                              <KineticBar
                                percent={item.score * 10}
                                barClassName={tone.bar}
                                delay={0.08 * idx}
                              />
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  </SpotlightCard>
                </ScrollSection>

                {/* Chapter 01: Light */}
                <ScrollSection y={26} delay={0.04}>
                  <SpotlightCard
                    spotlightColor="rgba(255, 217, 160, 0.16)"
                    className={`rounded-xl border p-5 transition-all duration-200 ${
                      highlight === 'lighting'
                        ? 'border-[#FFD9A0]/65 bg-[#181D24] shadow-[0_18px_50px_-24px_rgba(255,217,160,0.28)]'
                        : 'border-white/10 bg-[#13181E]/95 hover:border-white/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Sun className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                          <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                            01. Light
                          </h2>
                          <span className="text-xs font-semibold tabular-nums text-[#FFD9A0]">
                            {analysis.lighting.score}/10
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9AA4AE]">
                          {analysis.lighting.condition} · {analysis.lighting.direction} ·{' '}
                          {analysis.lighting.quality}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={highlight === 'lighting'}
                        onClick={() => toggleHighlight('lighting')}
                        className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 ${
                          highlight === 'lighting'
                            ? 'bg-[#C92428] text-white'
                            : 'border border-white/12 bg-white/[0.04] text-[#EEF1F4] hover:border-white/30 hover:bg-white/[0.1]'
                        }`}
                      >
                        {highlight === 'lighting' ? 'Showing on photo' : 'Spotlight'}
                      </button>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#BAC4CE]">
                      {analysis.lighting.explanation}
                    </p>

                    {analysis.lighting.fixes.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-white/10 pt-3.5">
                        <div className="text-xs font-semibold text-[#FFD9A0]">
                          How to improve it
                        </div>
                        <ul className="space-y-2 text-sm text-[#EEF1F4]">
                          {analysis.lighting.fixes.map((fix, i) => (
                            <motion.li
                              key={i}
                              whileHover={{ x: 4 }}
                              transition={{ duration: 0.16 }}
                              className="flex items-start gap-2.5"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B6E]"
                                aria-hidden="true"
                              />
                              <span>{fix}</span>
                            </motion.li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </SpotlightCard>
                </ScrollSection>

                {/* Chapter 02: Framing & Crop */}
                <ScrollSection y={26} delay={0.06}>
                  <SpotlightCard
                    spotlightColor="rgba(229, 56, 59, 0.16)"
                    className={`rounded-xl border p-5 transition-all duration-200 ${
                      highlight === 'composition'
                        ? 'border-[#E5383B]/70 bg-[#181D24] shadow-[0_18px_50px_-24px_rgba(229,56,59,0.3)]'
                        : 'border-white/10 bg-[#13181E]/95 hover:border-white/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Frame className="h-4 w-4 text-[#FF6B6E]" aria-hidden="true" />
                          <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                            02. Framing & crop
                          </h2>
                          <span className="text-xs font-semibold tabular-nums text-[#FF6B6E]">
                            {analysis.composition.score}/10
                          </span>
                        </div>
                        <p className="mt-1 text-xs tabular-nums text-[#9AA4AE]">
                          {Math.abs(analysis.composition.horizonTiltDeg) >= 1.5
                            ? `Horizon tilted ${analysis.composition.horizonTiltDeg > 0 ? '+' : ''}${analysis.composition.horizonTiltDeg.toFixed(1)}°`
                            : 'Horizon is level'}
                          {analysis.composition.shortNote
                            ? ` · ${analysis.composition.shortNote}`
                            : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={highlight === 'composition'}
                        onClick={() => toggleHighlight('composition')}
                        className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 ${
                          highlight === 'composition'
                            ? 'bg-[#C92428] text-white'
                            : 'border border-white/12 bg-white/[0.04] text-[#EEF1F4] hover:border-white/30 hover:bg-white/[0.1]'
                        }`}
                      >
                        {highlight === 'composition' ? 'Showing crop' : 'Preview crop'}
                      </button>
                    </div>

                    {analysis.composition.issues.length > 0 && (
                      <p className="mt-3 text-sm leading-relaxed text-[#BAC4CE]">
                        {analysis.composition.issues.join(' ')}
                      </p>
                    )}

                    {analysis.composition.fixes.length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-white/10 pt-3.5">
                        <div className="text-xs font-semibold text-[#FFD9A0]">How to reframe</div>
                        <ul className="space-y-2 text-sm text-[#EEF1F4]">
                          {analysis.composition.fixes.map((fix, i) => (
                            <motion.li
                              key={i}
                              whileHover={{ x: 4 }}
                              transition={{ duration: 0.16 }}
                              className="flex items-start gap-2.5"
                            >
                              <CheckCircle2
                                className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B6E]"
                                aria-hidden="true"
                              />
                              <span>{fix}</span>
                            </motion.li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </SpotlightCard>
                </ScrollSection>

                {/* Chapter 03: Camera Position */}
                <ScrollSection y={26} delay={0.08}>
                  <SpotlightCard
                    spotlightColor="rgba(238, 241, 244, 0.12)"
                    className={`rounded-xl border p-5 transition-all duration-200 ${
                      highlight === 'camera'
                        ? 'border-white/45 bg-[#181D24]'
                        : 'border-white/10 bg-[#13181E]/95 hover:border-white/22'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Crosshair className="h-4 w-4 text-[#EEF1F4]" aria-hidden="true" />
                          <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                            03. Camera position
                          </h2>
                          <span className="text-xs font-semibold tabular-nums text-[#C6CED6]">
                            {analysis.camera.score}/10
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#9AA4AE]">
                          Now: {analysis.camera.currentAngle} → Try:{' '}
                          <span className="text-[#EEF1F4]">{analysis.camera.suggestedAngle}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-pressed={highlight === 'camera'}
                        onClick={() => toggleHighlight('camera')}
                        className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 ${
                          highlight === 'camera'
                            ? 'bg-[#C92428] text-white'
                            : 'border border-white/12 bg-white/[0.04] text-[#EEF1F4] hover:border-white/30 hover:bg-white/[0.1]'
                        }`}
                      >
                        {highlight === 'camera' ? 'Showing level' : 'Spotlight'}
                      </button>
                    </div>

                    <ul className="mt-3.5 space-y-2 text-sm text-[#EEF1F4]">
                      {analysis.camera.moveInstruction && (
                        <motion.li
                          whileHover={{ x: 4 }}
                          transition={{ duration: 0.16 }}
                          className="flex items-start gap-2.5"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B6E]"
                            aria-hidden="true"
                          />
                          <span>{analysis.camera.moveInstruction}</span>
                        </motion.li>
                      )}
                      {analysis.camera.distanceAdvice && (
                        <motion.li
                          whileHover={{ x: 4 }}
                          transition={{ duration: 0.16 }}
                          className="flex items-start gap-2.5"
                        >
                          <CheckCircle2
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B6E]"
                            aria-hidden="true"
                          />
                          <span>{analysis.camera.distanceAdvice}</span>
                        </motion.li>
                      )}
                    </ul>
                  </SpotlightCard>
                </ScrollSection>

                {/* Chapter 04: Pose Ideas — ONLY when people are present */}
                {analysis.pose.applicable && (
                  <ScrollSection y={26} delay={0.1}>
                    <SpotlightCard
                      spotlightColor="rgba(229, 56, 59, 0.16)"
                      className={`rounded-xl border p-5 transition-all duration-200 ${
                        highlight === 'pose'
                          ? 'border-[#E5383B]/70 bg-[#181D24]'
                          : 'border-white/10 bg-[#13181E]/95 hover:border-white/22'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                            <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                              04. Pose ideas
                            </h2>
                            <span className="text-xs font-semibold tabular-nums text-[#FFD9A0]">
                              {analysis.pose.score}/10
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#9AA4AE]">
                            Natural direction matched to this scene
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-pressed={highlight === 'pose'}
                          onClick={() => toggleHighlight('pose')}
                          className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1 text-xs font-semibold transition-all duration-150 ${
                            highlight === 'pose'
                              ? 'bg-[#C92428] text-white'
                              : 'border border-white/12 bg-white/[0.04] text-[#EEF1F4] hover:border-white/30 hover:bg-white/[0.1]'
                          }`}
                        >
                          {highlight === 'pose' ? 'Showing on photo' : 'Spotlight'}
                        </button>
                      </div>

                      <div className="mt-4 space-y-3">
                        {analysis.pose.suggestions.map((pose, pIdx) => (
                          <div
                            key={pIdx}
                            className="rounded-lg border border-white/10 bg-[#0E1114]/70 p-4 transition-colors hover:border-white/22"
                          >
                            <h3 className="font-display text-sm font-semibold text-[#EEF1F4]">
                              {pose.name}
                            </h3>
                            <ol className="mt-2 space-y-1.5 text-sm text-[#BAC4CE]">
                              {pose.steps.map((step, sIdx) => (
                                <li key={sIdx} className="flex items-start gap-2">
                                  <span className="font-semibold tabular-nums text-[#FFD9A0]">
                                    {sIdx + 1}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        ))}
                      </div>
                    </SpotlightCard>
                  </ScrollSection>
                )}

                {/* Chapter 05: Contextual Follow-Up Q&A */}
                <ScrollSection y={26} delay={0.12}>
                  <SpotlightCard
                    spotlightColor="rgba(255, 217, 160, 0.12)"
                    className="rounded-xl border border-white/10 bg-[#13181E]/95 p-5"
                  >
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                      <h2 className="font-display text-base font-bold text-[#EEF1F4]">
                        Ask a follow-up
                      </h2>
                    </div>

                    {activePhoto.followUps.length === 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {QUICK_FOLLOWUPS.map((prompt) => (
                          <motion.button
                            key={prompt}
                            type="button"
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.98 }}
                            disabled={followUpBusy}
                            onClick={() => sendQuestion(prompt)}
                            className="min-h-[36px] rounded-lg border border-white/12 bg-[#0E1114]/80 px-3 py-1.5 text-xs font-medium text-[#D8E0E8] transition-colors hover:border-[#FFD9A0]/50 hover:text-white"
                          >
                            {prompt}
                          </motion.button>
                        ))}
                      </div>
                    )}

                    {activePhoto.followUps.length > 0 && (
                      <div className="mt-3.5 space-y-2.5 border-t border-white/10 pt-3.5">
                        {activePhoto.followUps.map((msg, idx) => (
                          <motion.div
                            key={idx}
                            initial={{ opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.25 }}
                            className={`rounded-lg p-3.5 text-sm leading-relaxed ${
                              msg.role === 'user'
                                ? 'bg-white/[0.08] font-medium text-[#EEF1F4]'
                                : 'border border-white/10 bg-[#0E1114]/85 text-[#D8E0E8]'
                            }`}
                          >
                            <span
                              className={`mb-1 block text-[11px] font-semibold ${
                                msg.role === 'user' ? 'text-[#9AA4AE]' : 'text-[#FFD9A0]'
                              }`}
                            >
                              {msg.role === 'user' ? 'You' : 'AAKSHA'}
                            </span>
                            {msg.text}
                          </motion.div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleFollowUpSubmit} className="mt-4 flex gap-2">
                      <input
                        type="text"
                        value={questionInput}
                        onChange={(e) => setQuestionInput(e.target.value)}
                        placeholder="Ask about light, crop, or angle for this shot…"
                        aria-label="Ask a follow-up question about this photo"
                        className="min-h-[44px] flex-1 rounded-lg border border-white/12 bg-[#0E1114]/90 px-3.5 py-2 text-sm text-[#EEF1F4] placeholder:text-[#7D8892] focus:border-[#FFD9A0]/60 focus:outline-none"
                      />
                      <ClickSpark sparkColor="#FFD9A0" sparkCount={7} sparkRadius={22}>
                        <button
                          type="submit"
                          disabled={followUpBusy || !questionInput.trim()}
                          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg bg-[#EEF1F4] px-4 py-2 text-sm font-semibold text-[#0E1114] transition-colors hover:bg-white disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-[#9AA4AE]"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span>{followUpBusy ? '…' : 'Ask'}</span>
                        </button>
                      </ClickSpark>
                    </form>
                    {followUpError && (
                      <p className="mt-2 text-xs text-[#FF6B6E]">{followUpError}</p>
                    )}
                  </SpotlightCard>
                </ScrollSection>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#8E98A1]">
                  <span>Scores measure photographic technique only.</span>
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#EEF1F4] transition-colors hover:text-[#FFD9A0]"
                  >
                    <Images className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Capture or upload another</span>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default AnalysisScreen;
