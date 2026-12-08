import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  RefreshCw,
  Target,
} from 'lucide-react';
import TiltedCard from '../components/reactbits/TiltedCard';
import { generatePracticeChallenges } from '../lib/gemini';
import type { PracticeChallenge, SessionPhoto, UserPreferences } from '../types';

interface PracticeScreenProps {
  photos: SessionPhoto[];
  preferences: UserPreferences;
  challenges: PracticeChallenge[];
  onSetChallenges: (next: PracticeChallenge[]) => void;
  onStartDrillInStudio: (challenge: PracticeChallenge) => void;
}

export const PracticeScreen: React.FC<PracticeScreenProps> = ({
  photos,
  preferences,
  challenges,
  onSetChallenges,
  onStartDrillInStudio,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const sessionIssues = useMemo(() => {
    const collected: string[] = [];
    photos.forEach((p) => {
      if (!p.analysis) return;
      collected.push(p.analysis.topFix);
      collected.push(...p.analysis.lighting.fixes);
      collected.push(...p.analysis.composition.issues);
      collected.push(...p.analysis.composition.fixes);
    });
    return Array.from(new Set(collected)).slice(0, 10);
  }, [photos]);

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const next = await generatePracticeChallenges(sessionIssues, preferences);
      onSetChallenges(next);
    } catch (err: any) {
      setError(err?.message || 'Could not create practice challenges right now.');
    } finally {
      setLoading(false);
    }
  };

  const incrementProgress = (id: string) => {
    onSetChallenges(
      challenges.map((c) => {
        if (c.id !== id) return c;
        const nextCount = Math.min(c.targetCount, (c.completedCount ?? 0) + 1);
        return { ...c, completedCount: nextCount };
      })
    );
  };

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-8 sm:px-6 lg:py-10">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#23272B] sm:text-3xl">
              Practice drills
            </h1>
            <p className="mt-1 max-w-[62ch] text-sm text-[#505A63] sm:text-base">
              {sessionIssues.length > 0
                ? `Three focused assignments built from the ${photos.filter((p) => p.analysis).length} photo${photos.filter((p) => p.analysis).length === 1 ? '' : 's'} analyzed this session.`
                : `Tailored ${preferences.shootingMode.toLowerCase()} exercises for ${preferences.skillLevel.toLowerCase()} photographers. Analyze a photo first for feedback-matched drills.`}
            </p>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#BE1F26] disabled:cursor-not-allowed disabled:bg-[#8E98A1]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {loading
                ? 'Building drills…'
                : challenges.length > 0
                  ? 'Refresh drills'
                  : sessionIssues.length > 0
                    ? 'Generate drills from my shots'
                    : 'Generate starter drills'}
            </span>
          </button>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-sm border border-[#D7262E]/50 bg-[#F5F8FA] p-4 text-sm text-[#23272B]">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D7262E]" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {challenges.length === 0 && !loading ? (
          <div className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-8 text-center">
            <Target className="mx-auto h-8 w-8 text-[#23272B]" aria-hidden="true" />
            <h2 className="font-display mt-3 text-xl font-semibold text-[#23272B]">
              Ready for three short camera exercises?
            </h2>
            <p className="mx-auto mt-2 max-w-[54ch] text-sm text-[#505A63]">
              {sessionIssues.length > 0
                ? 'AAKSHA spotted recurring lighting and framing opportunities in your shots. Tap above to build 3 custom drills.'
                : 'Generate 3 starter exercises for your mode now, or analyze a photo first so drills match your exact habits.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {challenges.map((challenge, idx) => {
              const done = challenge.completedCount ?? 0;
              const isFinished = done >= challenge.targetCount;

              return (
                <TiltedCard
                  key={challenge.id}
                  captionText={challenge.title}
                  rotateAmplitude={7}
                  scaleOnHover={1.015}
                  className="h-full"
                >
                  <article className="flex h-full flex-col justify-between rounded-sm border border-[#8E98A1]/50 bg-[#F5F8FA] p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-[#505A63] tabular-nums">
                        <span>
                          Drill 0{idx + 1} · {challenge.targetSkill}
                        </span>
                        <span className={isFinished ? 'font-semibold text-[#23272B]' : ''}>
                          {done}/{challenge.targetCount} frames
                        </span>
                      </div>

                      <h2 className="font-display mt-3 text-lg font-semibold leading-snug text-[#23272B]">
                        {challenge.title}
                      </h2>

                      <p className="mt-2 text-sm leading-relaxed text-[#505A63]">
                        {challenge.brief}
                      </p>

                      <ol className="mt-4 space-y-2 border-t border-[#8E98A1]/25 pt-4 text-sm text-[#23272B]">
                        {challenge.steps.map((step, sIdx) => (
                          <li key={sIdx} className="flex items-start gap-2">
                            <span className="font-semibold tabular-nums text-[#D7262E]">
                              {sIdx + 1}.
                            </span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#8E98A1]/25 pt-4">
                      <button
                        type="button"
                        onClick={() => onStartDrillInStudio(challenge)}
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-md bg-[#23272B] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1C2126]"
                      >
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Practice in Studio</span>
                      </button>

                      <button
                        type="button"
                        disabled={isFinished}
                        onClick={() => incrementProgress(challenge.id)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-md border border-[#8E98A1]/60 px-3 py-2 text-xs font-semibold text-[#23272B] transition-colors hover:border-[#23272B] disabled:border-[#23272B] disabled:bg-[#E9EEF2]"
                      >
                        {isFinished ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#D7262E]" aria-hidden="true" />
                            <span>Done</span>
                          </>
                        ) : (
                          <span>+1 frame</span>
                        )}
                      </button>
                    </div>
                  </article>
                </TiltedCard>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};

export default PracticeScreen;
