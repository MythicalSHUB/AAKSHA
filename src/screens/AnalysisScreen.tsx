import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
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
import ShinyText from '../components/reactbits/ShinyText';
import AnimatedContent from '../components/reactbits/AnimatedContent';
import CountUp from '../components/reactbits/CountUp';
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
    return { bar: 'bg-[#1D7A4C]', label: 'Strong', text: 'text-[#1D7A4C]' };
  }
  if (score >= 6) {
    return { bar: 'bg-[#B97B18]', label: 'Good', text: 'text-[#9A630E]' };
  }
  return { bar: 'bg-[#D7262E]', label: 'Needs fix', text: 'text-[#D7262E]' };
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

  if (!activePhoto) {
    return (
      <main className="min-h-[calc(100vh-4rem)] bg-[#E9EEF2] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-8">
          <div className="light-table-plate rounded-md p-8 text-center">
            <PenTool className="mx-auto h-8 w-8 text-[#D7262E]" aria-hidden="true" />
            <h1 className="font-display mt-3 text-2xl font-bold text-[#23272B]">
              Place a photo on the light table
            </h1>
            <p className="mx-auto mt-2 max-w-[50ch] text-sm text-[#4F5963]">
              Shoot a frame in Studio, upload one from your device, or pick any contact proof below
              to see clear framing marks and step-by-step fixes.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={onGoToStudio}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE1F26]"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Open camera</span>
              </button>
            </div>
          </div>

          <div className="light-table-plate rounded-md p-5">
            <h2 className="font-display mb-4 text-base font-semibold text-[#23272B]">
              Sample contact proofs
            </h2>
            <div className="grid gap-5 sm:grid-cols-3">
              {SAMPLE_PHOTOS.map((sample, idx) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="group text-left"
                >
                  <div className="mb-1.5 flex items-center justify-between text-xs text-[#4F5963] tabular-nums">
                    <span className="font-semibold text-[#23272B]">0{idx + 1}A</span>
                    <span>{sample.mode}</span>
                  </div>
                  <img
                    src={sample.url}
                    alt={sample.alt}
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full rounded-[3px] border border-[#CFD7DF] object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="font-display mt-2 block text-sm font-semibold text-[#23272B] group-hover:text-[#D7262E]">
                    {sample.title}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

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

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#E9EEF2] px-4 py-6 sm:px-6 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Session contact-sheet filmstrip */}
        {photos.length > 1 && (
          <div
            className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
            aria-label="Session frames"
          >
            {photos.map((p, idx) => {
              const selected = p.id === activePhoto.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectPhoto(p.id);
                    setHighlight('all');
                  }}
                  className={`flex min-h-[46px] shrink-0 items-center gap-2.5 rounded-md border px-2.5 py-1.5 text-left transition-colors ${
                    selected
                      ? 'border-[#D7262E] bg-white'
                      : 'border-[#CFD7DF] bg-[#F7F9FB] hover:border-[#23272B]'
                  }`}
                >
                  <img
                    src={p.dataUrl}
                    alt={p.label}
                    referrerPolicy="no-referrer"
                    className="h-9 w-11 rounded-[2px] object-cover"
                  />
                  <span className="pr-1">
                    <span className="block text-xs font-semibold tabular-nums text-[#23272B]">
                      0{idx + 1}A
                    </span>
                    <span className="block max-w-[110px] truncate text-[11px] text-[#4F5963]">
                      {p.mode}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* #1 Priority Fix Top Banner */}
        {analysis && !isAnalyzing && (
          <section
            aria-label="Most important fix"
            className="light-table-plate flex flex-col justify-between gap-4 rounded-md px-5 py-4 sm:flex-row sm:items-center sm:px-6"
          >
            <div className="flex items-start gap-3.5">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#D7262E]/10 text-[#D7262E]">
                <PenTool className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-medium tabular-nums text-[#4F5963]">
                  Start here · {analysis.scene.type}
                  {overallScore !== null ? ` · ${overallScore}/10 — ${overallVerdict}` : ''}
                </p>
                <h1 className="font-display mt-0.5 text-xl font-bold leading-snug tracking-[-0.02em] text-[#23272B]">
                  {analysis.topFix}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#BE1F26]"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Retake with tips</span>
              </button>
              {photos.length >= 2 && (
                <button
                  type="button"
                  onClick={onGoToCompare}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#23272B] bg-white px-4 py-2 text-sm font-semibold text-[#23272B] transition-colors hover:bg-[#F7F9FB]"
                >
                  <Columns2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Compare</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Main 2-Column Light Table Layout */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left Sticky Illuminated Contact Print Mount (7 cols) */}
          <div className="lg:sticky lg:top-20 lg:col-span-7">
            <div className="light-table-plate rounded-md p-3 sm:p-4">
              {/* Contact print header */}
              <div className="mb-2.5 flex items-center justify-between text-xs tabular-nums text-[#4F5963]">
                <span className="font-semibold text-[#23272B]">
                  Frame 0{activeIdx + 1}A · {activePhoto.label}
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
                <div className="flex items-center justify-center rounded-lg bg-[#11151A] p-2 sm:p-4">
                  <div className="relative inline-block max-w-full overflow-hidden rounded-[3px] leading-none">
                    <img
                      src={activePhoto.dataUrl}
                      alt={activePhoto.label}
                      referrerPolicy="no-referrer"
                      className="block max-h-[62vh] max-w-full h-auto w-auto"
                    />
                    {isAnalyzing && (
                      <div className="pointer-events-none absolute inset-0 border-2 border-[#D7262E]/75" />
                    )}
                  </div>
                </div>
              )}

              {/* Interactive Layer Toolbar + Plain-English Visual Key */}
              {analysis && !isAnalyzing ? (
                <div className="mt-3 space-y-2.5 border-t border-[#E4E9EE] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      role="group"
                      aria-label="Overlay focus filter"
                    >
                      {layerButtons.map((btn) => {
                        const active = showMarks && highlight === btn.id;
                        return (
                          <button
                            key={btn.id}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setShowMarks(true);
                              setHighlight(btn.id);
                            }}
                            className={`min-h-[38px] rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[#D7262E] text-white'
                                : 'bg-[#E9EEF2] text-[#23272B] hover:bg-[#DCE3E9]'
                            }`}
                          >
                            {btn.label}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowMarks((v) => !v)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[#CFD7DF] bg-white px-3 py-1 text-xs font-semibold text-[#23272B] hover:border-[#23272B]"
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
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded bg-[#F5F8FA] px-3 py-2 text-[11px] text-[#4F5963]">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full bg-[#E0A134]"
                            aria-hidden="true"
                          />
                          <span>Gold arrow = light direction</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full bg-[#D7262E]"
                            aria-hidden="true"
                          />
                          <span>Red frame = subject & suggested crop</span>
                        </span>
                        {Math.abs(analysis.composition.horizonTiltDeg) >= 1.5 && (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="h-0.5 w-3 border-t-2 border-dashed border-[#23272B]"
                              aria-hidden="true"
                            />
                            <span>Dashed line = true level</span>
                          </span>
                        )}
                      </div>
                      <span className="text-[#6B7680]">Click any tag on the photo to inspect</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-3 flex items-center justify-between gap-3">
                  <div className="light-table-ruler h-2 flex-1 opacity-45" aria-hidden="true" />
                  <span className="text-xs tabular-nums text-[#4F5963]">
                    {isAnalyzing ? `Inspecting · ${elapsedSec.toFixed(1)}s` : 'Ready'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Clear Scannable Critique Sheet (5 cols) */}
          <div className="space-y-4 lg:col-span-5">
            {/* Fast transparent loading state with ShinyText */}
            {isAnalyzing && (
              <div className="light-table-plate rounded-md p-6">
                <div className="flex items-baseline justify-between gap-3">
                  <ShinyText
                    text="Reading the light and framing…"
                    className="font-display text-lg font-bold"
                  />
                  <span className="text-xs font-medium tabular-nums text-[#4F5963]">
                    {elapsedSec.toFixed(1)}s
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#4F5963]">
                  Mapping subject placement, horizon tilt, light direction, and camera height for
                  your {activePhoto.mode.toLowerCase()} shot.
                </p>
                <div className="mt-5 space-y-3 border-t border-[#E4E9EE] pt-4" aria-hidden="true">
                  <div className="h-3 w-3/4 rounded bg-[#E9EEF2]" />
                  <div className="h-3 w-5/6 rounded bg-[#E9EEF2]" />
                  <div className="h-3 w-2/3 rounded bg-[#E9EEF2]" />
                </div>
              </div>
            )}

            {/* Error state with clear retry */}
            {!isAnalyzing && analysisError && (
              <div className="light-table-plate rounded-md border-[#D7262E]/50 p-6">
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#D7262E]"
                    aria-hidden="true"
                  />
                  <div>
                    <h2 className="font-display text-base font-bold text-[#23272B]">
                      Could not finish analyzing this photo
                    </h2>
                    <p className="mt-1 text-sm text-[#4F5963]">{analysisError}</p>
                    <button
                      type="button"
                      onClick={() => onRetryAnalysis(activePhoto)}
                      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#BE1F26]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry analysis</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Loaded Editorial Critique */}
            {!isAnalyzing && analysis && (
              <>
                {analysis.confidence === 'low' && (
                  <div className="light-table-plate flex items-start gap-3 rounded-md border-[#E3A43A] p-4 text-sm">
                    <AlertCircle
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#23272B]"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="font-semibold text-[#23272B]">Low image clarity</span>
                      <p className="mt-0.5 text-[#4F5963]">
                        {analysis.unclearReason ||
                          'This frame is dim or soft — add more light or steady your hands before retaking.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* At-a-Glance Score Breakdown (Click any category to spotlight on photo) */}
                <AnimatedContent delay={0.02}>
                  <div className="light-table-plate rounded-md p-4 sm:p-5">
                    <p className="text-sm leading-relaxed text-[#23272B]">
                      {analysis.scene.summary}
                    </p>

                    <div
                      className={`mt-4 grid gap-2.5 border-t border-[#E4E9EE] pt-4 ${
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
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => toggleHighlight(item.id)}
                            className={`rounded-md border p-2.5 text-left transition-colors ${
                              isSelected
                                ? 'border-[#D7262E] bg-[#D7262E]/[0.05]'
                                : 'border-[#E4E9EE] bg-[#F7F9FB] hover:border-[#23272B]/40'
                            }`}
                          >
                            <div className="flex items-baseline justify-between">
                              <span className="text-xs font-semibold text-[#4F5963]">
                                {item.label}
                              </span>
                              <span className={`text-[10px] font-semibold ${tone.text}`}>
                                {tone.label}
                              </span>
                            </div>
                            <div className="font-display mt-1 text-xl font-bold leading-none tabular-nums text-[#23272B]">
                              <CountUp to={item.score} delay={idx * 0.05} />
                              <span className="text-xs font-normal text-[#6B7680]">/10</span>
                            </div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#DCE3E9]">
                              <div
                                className={`h-full rounded-full ${tone.bar}`}
                                style={{ width: `${Math.max(10, Math.min(100, item.score * 10))}%` }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </AnimatedContent>

                {/* Detailed Step-by-Step Critique Sections */}
                <AnimatedContent delay={0.08}>
                  <div className="light-table-plate divide-y divide-[#E4E9EE] rounded-md overflow-hidden">
                    {/* 1. Light */}
                    <section
                      className={`p-5 transition-colors ${
                        highlight === 'lighting' ? 'bg-[#FFFBF2]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Sun className="h-4 w-4 text-[#B97B18]" aria-hidden="true" />
                            <h2 className="font-display text-base font-bold text-[#23272B]">
                              1. Light
                            </h2>
                            <span className="text-xs font-semibold tabular-nums text-[#4F5963]">
                              {analysis.lighting.score}/10
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#4F5963]">
                            {analysis.lighting.condition} · {analysis.lighting.direction} ·{' '}
                            {analysis.lighting.quality}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-pressed={highlight === 'lighting'}
                          onClick={() => toggleHighlight('lighting')}
                          className={`min-h-[34px] shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            highlight === 'lighting'
                              ? 'bg-[#D7262E] text-white'
                              : 'bg-[#E9EEF2] text-[#23272B] hover:bg-[#DCE3E9]'
                          }`}
                        >
                          {highlight === 'lighting' ? 'Showing on photo' : 'Spotlight'}
                        </button>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#4F5963]">
                        {analysis.lighting.explanation}
                      </p>

                      {analysis.lighting.fixes.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#23272B]">
                            How to improve it
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#23272B]">
                            {analysis.lighting.fixes.map((fix, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#D7262E]"
                                  aria-hidden="true"
                                />
                                <span>{fix}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>

                    {/* 2. Framing & composition */}
                    <section
                      className={`p-5 transition-colors ${
                        highlight === 'composition' ? 'bg-[#FFF5F5]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Frame className="h-4 w-4 text-[#D7262E]" aria-hidden="true" />
                            <h2 className="font-display text-base font-bold text-[#23272B]">
                              2. Framing & crop
                            </h2>
                            <span className="text-xs font-semibold tabular-nums text-[#4F5963]">
                              {analysis.composition.score}/10
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs tabular-nums text-[#4F5963]">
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
                          className={`min-h-[34px] shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            highlight === 'composition'
                              ? 'bg-[#D7262E] text-white'
                              : 'bg-[#E9EEF2] text-[#23272B] hover:bg-[#DCE3E9]'
                          }`}
                        >
                          {highlight === 'composition' ? 'Showing crop' : 'Preview crop'}
                        </button>
                      </div>

                      {analysis.composition.issues.length > 0 && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#4F5963]">
                          {analysis.composition.issues.join(' ')}
                        </p>
                      )}

                      {analysis.composition.fixes.length > 0 && (
                        <div className="mt-3 space-y-1.5">
                          <div className="text-[11px] font-semibold text-[#23272B]">
                            How to reframe
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#23272B]">
                            {analysis.composition.fixes.map((fix, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <CheckCircle2
                                  className="mt-0.5 h-4 w-4 shrink-0 text-[#D7262E]"
                                  aria-hidden="true"
                                />
                                <span>{fix}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </section>

                    {/* 3. Camera position */}
                    <section
                      className={`p-5 transition-colors ${
                        highlight === 'camera' ? 'bg-[#F5F8FA]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <Crosshair className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                            <h2 className="font-display text-base font-bold text-[#23272B]">
                              3. Camera position
                            </h2>
                            <span className="text-xs font-semibold tabular-nums text-[#4F5963]">
                              {analysis.camera.score}/10
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#4F5963]">
                            Now: {analysis.camera.currentAngle} → Try:{' '}
                            {analysis.camera.suggestedAngle}
                          </p>
                        </div>
                        <button
                          type="button"
                          aria-pressed={highlight === 'camera'}
                          onClick={() => toggleHighlight('camera')}
                          className={`min-h-[34px] shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                            highlight === 'camera'
                              ? 'bg-[#D7262E] text-white'
                              : 'bg-[#E9EEF2] text-[#23272B] hover:bg-[#DCE3E9]'
                          }`}
                        >
                          {highlight === 'camera' ? 'Showing level' : 'Spotlight'}
                        </button>
                      </div>

                      <ul className="mt-3 space-y-1.5 text-sm text-[#23272B]">
                        {analysis.camera.moveInstruction && (
                          <li className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#D7262E]"
                              aria-hidden="true"
                            />
                            <span>{analysis.camera.moveInstruction}</span>
                          </li>
                        )}
                        {analysis.camera.distanceAdvice && (
                          <li className="flex items-start gap-2">
                            <CheckCircle2
                              className="mt-0.5 h-4 w-4 shrink-0 text-[#D7262E]"
                              aria-hidden="true"
                            />
                            <span>{analysis.camera.distanceAdvice}</span>
                          </li>
                        )}
                      </ul>
                    </section>

                    {/* 4. Pose — ONLY when people are present */}
                    {analysis.pose.applicable && (
                      <section
                        className={`p-5 transition-colors ${
                          highlight === 'pose' ? 'bg-[#FFF5F5]' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <UserCheck className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                              <h2 className="font-display text-base font-bold text-[#23272B]">
                                4. Pose ideas
                              </h2>
                              <span className="text-xs font-semibold tabular-nums text-[#4F5963]">
                                {analysis.pose.score}/10
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#4F5963]">
                              Quick adjustments matched to this scene
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-pressed={highlight === 'pose'}
                            onClick={() => toggleHighlight('pose')}
                            className={`min-h-[34px] shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                              highlight === 'pose'
                                ? 'bg-[#D7262E] text-white'
                                : 'bg-[#E9EEF2] text-[#23272B] hover:bg-[#DCE3E9]'
                            }`}
                          >
                            {highlight === 'pose' ? 'Showing on photo' : 'Spotlight'}
                          </button>
                        </div>

                        <div className="mt-3 space-y-3">
                          {analysis.pose.suggestions.map((pose, pIdx) => (
                            <div
                              key={pIdx}
                              className="rounded-md border border-[#E4E9EE] bg-[#F7F9FB] p-3.5"
                            >
                              <h3 className="font-display text-sm font-semibold text-[#23272B]">
                                {pose.name}
                              </h3>
                              <ol className="mt-1.5 space-y-1 text-sm text-[#4F5963]">
                                {pose.steps.map((step, sIdx) => (
                                  <li key={sIdx} className="flex items-start gap-2">
                                    <span className="font-semibold tabular-nums text-[#23272B]">
                                      {sIdx + 1}.
                                    </span>
                                    <span>{step}</span>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                </AnimatedContent>

                {/* Contextual Follow-Up Q&A */}
                <AnimatedContent delay={0.14}>
                  <section className="light-table-plate rounded-md p-5">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                      <h2 className="font-display text-base font-bold text-[#23272B]">
                        Ask a follow-up
                      </h2>
                    </div>

                    {activePhoto.followUps.length === 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {QUICK_FOLLOWUPS.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            disabled={followUpBusy}
                            onClick={() => sendQuestion(prompt)}
                            className="min-h-[36px] rounded-md border border-[#CFD7DF] bg-[#F7F9FB] px-2.5 py-1 text-xs font-medium text-[#23272B] transition-colors hover:border-[#23272B]"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}

                    {activePhoto.followUps.length > 0 && (
                      <div className="mt-3 space-y-2.5 border-t border-[#E4E9EE] pt-3">
                        {activePhoto.followUps.map((msg, idx) => (
                          <div
                            key={idx}
                            className={`rounded-md p-3 text-sm leading-relaxed ${
                              msg.role === 'user'
                                ? 'bg-[#E9EEF2] font-medium text-[#23272B]'
                                : 'border border-[#E4E9EE] bg-[#FAFBFD] text-[#23272B]'
                            }`}
                          >
                            <span className="mb-0.5 block text-[11px] font-semibold text-[#4F5963]">
                              {msg.role === 'user' ? 'You' : 'AAKSHA'}
                            </span>
                            {msg.text}
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleFollowUpSubmit} className="mt-3 flex gap-2">
                      <input
                        type="text"
                        value={questionInput}
                        onChange={(e) => setQuestionInput(e.target.value)}
                        placeholder="Ask about light, crop, or angle for this shot…"
                        aria-label="Ask a follow-up question about this photo"
                        className="min-h-[44px] flex-1 rounded-md border border-[#CFD7DF] bg-[#FAFBFD] px-3 py-2 text-sm text-[#23272B] placeholder:text-[#8E98A1]"
                      />
                      <button
                        type="submit"
                        disabled={followUpBusy || !questionInput.trim()}
                        className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-[#23272B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1C2126] disabled:cursor-not-allowed disabled:bg-[#8E98A1]"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>{followUpBusy ? '…' : 'Ask'}</span>
                      </button>
                    </form>
                    {followUpError && (
                      <p className="mt-2 text-xs text-[#D7262E]">{followUpError}</p>
                    )}
                  </section>
                </AnimatedContent>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-[#4F5963]">
                  <span>Scores measure photographic technique only.</span>
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="inline-flex min-h-[40px] items-center gap-1.5 font-semibold text-[#23272B] hover:text-[#D7262E]"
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
