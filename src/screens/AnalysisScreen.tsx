import React, { useState } from 'react';
import {
  AlertCircle,
  Camera,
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
import type {
  HighlightMarkCategory,
  SessionPhoto,
} from '../types';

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
  const [showFollowUp, setShowFollowUp] = useState(false);
  const [questionInput, setQuestionInput] = useState('');
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [followUpError, setFollowUpError] = useState('');

  const toggleHighlight = (cat: HighlightMarkCategory) => {
    setShowMarks(true);
    setHighlight((prev) => (prev === cat ? 'all' : cat));
  };

  const handleFollowUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePhoto || !questionInput.trim() || followUpBusy) return;
    const q = questionInput.trim();
    setFollowUpBusy(true);
    setFollowUpError('');
    try {
      await onAskFollowUp(activePhoto, q);
      setQuestionInput('');
    } catch (err: any) {
      setFollowUpError(err?.message || 'Could not answer your question right now.');
    } finally {
      setFollowUpBusy(false);
    }
  };

  // Empty state when no photo has been captured or selected yet
  if (!activePhoto) {
    return (
      <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="rounded-md border border-[#8E98A1]/45 bg-[#F5F8FA] p-8 text-center">
            <PenTool className="mx-auto h-8 w-8 text-[#D7262E]" aria-hidden="true" />
            <h1 className="font-display mt-3 text-2xl font-bold text-[#23272B]">
              Place a photo on the light table
            </h1>
            <p className="mx-auto mt-2 max-w-[52ch] text-sm text-[#505A63]">
              Capture a frame in Studio, upload one from your device, or pick a sample below to see red grease-pencil notes on light, framing, camera angle, and pose.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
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

          <div className="mt-8">
            <h2 className="font-display mb-3 text-base font-semibold text-[#23272B]">
              Or analyze a sample contact frame
            </h2>
            <div className="grid gap-4 sm:grid-cols-3">
              {SAMPLE_PHOTOS.map((sample) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="overflow-hidden rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] text-left transition-colors hover:border-[#23272B]"
                >
                  <img
                    src={sample.url}
                    alt={sample.alt}
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                  <div className="p-3">
                    <span className="block text-sm font-semibold text-[#23272B]">{sample.title}</span>
                    <span className="mt-0.5 block text-xs text-[#505A63]">{sample.mode}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  const analysis = activePhoto.analysis;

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

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-6 sm:px-6 lg:py-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Session contact-sheet filmstrip if more than 1 photo */}
        {photos.length > 1 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar" aria-label="Session frames">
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
                  className={`flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-sm border px-2 py-1.5 text-left transition-colors ${
                    selected
                      ? 'border-[#D7262E] bg-[#F5F8FA]'
                      : 'border-[#8E98A1]/40 bg-[#E9EEF2] hover:border-[#23272B]'
                  }`}
                >
                  <img
                    src={p.dataUrl}
                    alt={p.label}
                    referrerPolicy="no-referrer"
                    className="h-9 w-11 rounded-[2px] object-cover"
                  />
                  <span className="pr-1">
                    <span className="block text-xs font-semibold text-[#23272B] tabular-nums">
                      Frame 0{idx + 1}
                    </span>
                    <span className="block max-w-[110px] truncate text-[11px] text-[#505A63]">
                      {p.mode}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Single "Most important fix" line at the top when analysis is ready */}
        {analysis && !isAnalyzing && (
          <section
            aria-label="Most important fix"
            className="flex flex-col justify-between gap-4 rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] px-5 py-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <PenTool className="mt-0.5 h-5 w-5 shrink-0 text-[#D7262E]" aria-hidden="true" />
              <div>
                <p className="text-xs font-medium text-[#505A63]">
                  Most important fix · {analysis.scene.type}
                </p>
                <p className="font-display mt-0.5 text-lg font-semibold leading-snug text-[#23272B]">
                  {analysis.topFix}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRetake}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#BE1F26]"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Retake with tips</span>
              </button>
              {photos.length >= 2 && (
                <button
                  type="button"
                  onClick={onGoToCompare}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#23272B] bg-transparent px-4 py-2 text-sm font-semibold text-[#23272B] transition-colors hover:bg-[#DCE3E9]"
                >
                  <Columns2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Compare</span>
                </button>
              )}
            </div>
          </section>
        )}

        {/* Main 2-column light table: Photo with grease-pencil marks + Coaching cards */}
        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Left column: Photo mount with interactive grease-pencil overlay */}
          <div className="space-y-3 lg:sticky lg:top-20 lg:col-span-6">
            {analysis && !isAnalyzing ? (
              <GreasePencilOverlay
                imageUrl={activePhoto.dataUrl}
                imageAlt={activePhoto.label}
                analysis={analysis}
                highlight={highlight}
                showMarks={showMarks}
              />
            ) : (
              <div className="overflow-hidden rounded-sm border border-[#8E98A1]/50 bg-[#1C2126]">
                <img
                  src={activePhoto.dataUrl}
                  alt={activePhoto.label}
                  referrerPolicy="no-referrer"
                  className="block max-h-[68vh] w-full object-contain"
                />
              </div>
            )}

            {/* Photo mount footer controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#505A63]">
              <div className="flex items-center gap-2">
                <span>{activePhoto.label}</span>
                <span aria-hidden="true">·</span>
                <span>{activePhoto.mode}</span>
              </div>

              {analysis && !isAnalyzing && (
                <div className="flex items-center gap-2">
                  {highlight !== 'all' && (
                    <button
                      type="button"
                      onClick={() => setHighlight('all')}
                      className="min-h-[36px] rounded border border-[#8E98A1]/50 px-2.5 py-1 font-medium text-[#23272B] hover:border-[#23272B]"
                    >
                      Show all marks
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowMarks((v) => !v)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[#8E98A1]/50 px-2.5 py-1 font-medium text-[#23272B] hover:border-[#23272B]"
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
              )}
            </div>
          </div>

          {/* Right column: Status, Result cards (AnimatedContent + CountUp), and Follow-up */}
          <div className="space-y-4 lg:col-span-6">
            {/* Analyzing state with ShinyText */}
            {isAnalyzing && (
              <div className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-6">
                <ShinyText
                  text="Reading the light, framing, and camera position…"
                  className="font-display text-lg font-semibold"
                />
                <p className="mt-2 text-sm text-[#505A63]">
                  Inspecting exposure balance, subject placement, horizon level, and pose options for your {activePhoto.mode.toLowerCase()} shot.
                </p>
              </div>
            )}

            {/* Error state with clear retry */}
            {!isAnalyzing && analysisError && (
              <div className="rounded-sm border border-[#D7262E]/50 bg-[#F5F8FA] p-6">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D7262E]" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#23272B]">
                      Could not finish analyzing this photo
                    </h2>
                    <p className="mt-1 text-sm text-[#505A63]">{analysisError}</p>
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

            {/* Loaded Result Cards */}
            {!isAnalyzing && analysis && (
              <>
                {/* Low confidence notice */}
                {analysis.confidence === 'low' && (
                  <div className="flex items-start gap-3 rounded-sm border border-[#E3A43A] bg-[#F5F8FA] p-4 text-sm">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#23272B]" aria-hidden="true" />
                    <div>
                      <span className="font-semibold text-[#23272B]">Low visual clarity</span>
                      <p className="mt-0.5 text-[#505A63]">
                        {analysis.unclearReason ||
                          'The frame is dim or soft, so take a steadier shot with more light before relying closely on these marks.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Scene summary line */}
                <p className="max-w-[66ch] text-sm leading-relaxed text-[#505A63]">
                  {analysis.scene.summary}
                </p>

                {/* 1. Light Card */}
                <AnimatedContent delay={0.03}>
                  <article className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Sun className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                          <h2 className="font-display text-base font-semibold text-[#23272B]">
                            Light
                          </h2>
                        </div>
                        <p className="mt-1 text-xs text-[#505A63]">
                          {analysis.lighting.condition} · {analysis.lighting.direction} · {analysis.lighting.quality}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-display text-2xl font-bold text-[#23272B]">
                          <CountUp to={analysis.lighting.score} />
                        </span>
                        <span className="text-xs text-[#505A63]">/10</span>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#23272B]">
                      {analysis.lighting.explanation}
                    </p>

                    {analysis.lighting.fixes.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-[#8E98A1]/25 pt-3 text-sm text-[#23272B]">
                        {analysis.lighting.fixes.map((fix, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D7262E]" aria-hidden="true" />
                            <span>{fix}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-4">
                      <button
                        type="button"
                        aria-pressed={highlight === 'lighting'}
                        onClick={() => toggleHighlight('lighting')}
                        className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          highlight === 'lighting'
                            ? 'border-[#D7262E] bg-[#D7262E] text-white'
                            : 'border-[#8E98A1]/60 bg-transparent text-[#23272B] hover:border-[#23272B]'
                        }`}
                      >
                        {highlight === 'lighting' ? 'Showing light mark' : 'Show on photo'}
                      </button>
                    </div>
                  </article>
                </AnimatedContent>

                {/* 2. Framing & Composition Card */}
                <AnimatedContent delay={0.1}>
                  <article className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Frame className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                          <h2 className="font-display text-base font-semibold text-[#23272B]">
                            Framing & composition
                          </h2>
                        </div>
                        <p className="mt-1 text-xs text-[#505A63] tabular-nums">
                          {Math.abs(analysis.composition.horizonTiltDeg) >= 1.5
                            ? `Horizon tilt ${analysis.composition.horizonTiltDeg > 0 ? '+' : ''}${analysis.composition.horizonTiltDeg}°`
                            : 'Horizon level'}
                          {analysis.composition.shortNote ? ` · Note: "${analysis.composition.shortNote}"` : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-display text-2xl font-bold text-[#23272B]">
                          <CountUp to={analysis.composition.score} delay={0.08} />
                        </span>
                        <span className="text-xs text-[#505A63]">/10</span>
                      </div>
                    </div>

                    {analysis.composition.issues.length > 0 && (
                      <p className="mt-3 text-sm leading-relaxed text-[#505A63]">
                        {analysis.composition.issues.join(' ')}
                      </p>
                    )}

                    {analysis.composition.fixes.length > 0 && (
                      <ul className="mt-3 space-y-1.5 border-t border-[#8E98A1]/25 pt-3 text-sm text-[#23272B]">
                        {analysis.composition.fixes.map((fix, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D7262E]" aria-hidden="true" />
                            <span>{fix}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-4">
                      <button
                        type="button"
                        aria-pressed={highlight === 'composition'}
                        onClick={() => toggleHighlight('composition')}
                        className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          highlight === 'composition'
                            ? 'border-[#D7262E] bg-[#D7262E] text-white'
                            : 'border-[#8E98A1]/60 bg-transparent text-[#23272B] hover:border-[#23272B]'
                        }`}
                      >
                        {highlight === 'composition' ? 'Showing framing marks' : 'Show on photo'}
                      </button>
                    </div>
                  </article>
                </AnimatedContent>

                {/* 3. Camera Position Card */}
                <AnimatedContent delay={0.17}>
                  <article className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Crosshair className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                          <h2 className="font-display text-base font-semibold text-[#23272B]">
                            Camera position
                          </h2>
                        </div>
                        <p className="mt-1 text-xs text-[#505A63]">
                          Now: {analysis.camera.currentAngle} · Try: {analysis.camera.suggestedAngle}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-display text-2xl font-bold text-[#23272B]">
                          <CountUp to={analysis.camera.score} delay={0.14} />
                        </span>
                        <span className="text-xs text-[#505A63]">/10</span>
                      </div>
                    </div>

                    <ul className="mt-3 space-y-1.5 border-t border-[#8E98A1]/25 pt-3 text-sm text-[#23272B]">
                      {analysis.camera.moveInstruction && (
                        <li className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D7262E]" aria-hidden="true" />
                          <span>{analysis.camera.moveInstruction}</span>
                        </li>
                      )}
                      {analysis.camera.distanceAdvice && (
                        <li className="flex items-start gap-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D7262E]" aria-hidden="true" />
                          <span>{analysis.camera.distanceAdvice}</span>
                        </li>
                      )}
                    </ul>

                    <div className="mt-4">
                      <button
                        type="button"
                        aria-pressed={highlight === 'camera'}
                        onClick={() => toggleHighlight('camera')}
                        className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                          highlight === 'camera'
                            ? 'border-[#D7262E] bg-[#D7262E] text-white'
                            : 'border-[#8E98A1]/60 bg-transparent text-[#23272B] hover:border-[#23272B]'
                        }`}
                      >
                        {highlight === 'camera' ? 'Showing camera guide' : 'Show on photo'}
                      </button>
                    </div>
                  </article>
                </AnimatedContent>

                {/* 4. Pose Card — ONLY rendered if people are present */}
                {analysis.pose.applicable && (
                  <AnimatedContent delay={0.24}>
                    <article className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                            <h2 className="font-display text-base font-semibold text-[#23272B]">
                              Pose suggestions
                            </h2>
                          </div>
                          <p className="mt-1 text-xs text-[#505A63]">
                            Technique score for stance & direction · matched to this scene
                          </p>
                        </div>
                        <div className="text-right">
                          <span className="font-display text-2xl font-bold text-[#23272B]">
                            <CountUp to={analysis.pose.score} delay={0.2} />
                          </span>
                          <span className="text-xs text-[#505A63]">/10</span>
                        </div>
                      </div>

                      <div className="mt-4 divide-y divide-[#8E98A1]/25 border-t border-[#8E98A1]/25">
                        {analysis.pose.suggestions.map((pose, pIdx) => (
                          <div key={pIdx} className="py-3 first:pt-3 last:pb-0">
                            <h3 className="font-display text-sm font-semibold text-[#23272B]">
                              {pose.name}
                            </h3>
                            <ol className="mt-1.5 space-y-1 text-sm text-[#505A63]">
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

                      <div className="mt-4">
                        <button
                          type="button"
                          aria-pressed={highlight === 'pose'}
                          onClick={() => toggleHighlight('pose')}
                          className={`min-h-[40px] rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            highlight === 'pose'
                              ? 'border-[#D7262E] bg-[#D7262E] text-white'
                              : 'border-[#8E98A1]/60 bg-transparent text-[#23272B] hover:border-[#23272B]'
                          }`}
                        >
                          {highlight === 'pose' ? 'Showing subject area' : 'Show on photo'}
                        </button>
                      </div>
                    </article>
                  </AnimatedContent>
                )}

                {/* Ask a follow-up section */}
                <section className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-[#23272B]" aria-hidden="true" />
                      <h2 className="font-display text-base font-semibold text-[#23272B]">
                        Ask a follow-up
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowFollowUp((v) => !v)}
                      className="min-h-[36px] text-xs font-semibold text-[#D7262E] hover:underline"
                    >
                      {showFollowUp ? 'Hide' : 'Ask about this photo'}
                    </button>
                  </div>

                  {(showFollowUp || activePhoto.followUps.length > 0) && (
                    <div className="mt-3 space-y-3">
                      {activePhoto.followUps.length > 0 && (
                        <div className="space-y-2.5 border-t border-[#8E98A1]/25 pt-3">
                          {activePhoto.followUps.map((msg, idx) => (
                            <div
                              key={idx}
                              className={`rounded-sm p-3 text-sm leading-relaxed ${
                                msg.role === 'user'
                                  ? 'bg-[#E9EEF2] font-medium text-[#23272B]'
                                  : 'border border-[#8E98A1]/30 bg-white text-[#23272B]'
                              }`}
                            >
                              <span className="mb-0.5 block text-xs text-[#505A63]">
                                {msg.role === 'user' ? 'You' : 'AAKSHA'}
                              </span>
                              {msg.text}
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={handleFollowUpSubmit} className="flex gap-2">
                        <input
                          type="text"
                          value={questionInput}
                          onChange={(e) => setQuestionInput(e.target.value)}
                          placeholder="e.g., Should I step left or switch to 2x zoom?"
                          aria-label="Ask a follow-up question about this photo"
                          className="min-h-[44px] flex-1 rounded-md border border-[#8E98A1]/60 bg-white px-3 py-2 text-sm text-[#23272B] placeholder:text-[#8E98A1]"
                        />
                        <button
                          type="submit"
                          disabled={followUpBusy || !questionInput.trim()}
                          className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-md bg-[#23272B] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1C2126] disabled:cursor-not-allowed disabled:bg-[#8E98A1]"
                        >
                          <Send className="h-4 w-4" aria-hidden="true" />
                          <span>{followUpBusy ? 'Sending…' : 'Ask'}</span>
                        </button>
                      </form>
                      {followUpError && <p className="text-xs text-[#D7262E]">{followUpError}</p>}
                    </div>
                  )}
                </section>

                {/* Bottom quick sample switcher for trying another frame */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-[#505A63]">
                  <span>Scores evaluate photographic technique only.</span>
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-[#23272B] hover:text-[#D7262E]"
                  >
                    <Images className="h-4 w-4" aria-hidden="true" />
                    <span>Capture or upload another photo</span>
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
