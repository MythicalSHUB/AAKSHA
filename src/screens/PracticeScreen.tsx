import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Check,
  Crosshair,
  Frame,
  RefreshCw,
  Sun,
  Target,
} from 'lucide-react';
import { LightRays } from '../components/reactbits/LightRays';
import SplitText from '../components/reactbits/SplitText';
import ShinyText from '../components/reactbits/ShinyText';
import SpotlightCard from '../components/reactbits/SpotlightCard';
import GlareHover from '../components/reactbits/GlareHover';
import TiltedCard from '../components/reactbits/TiltedCard';
import Magnet from '../components/reactbits/Magnet';
import ClickSpark from '../components/reactbits/ClickSpark';
import StarBorder from '../components/reactbits/StarBorder';
import ScrollVelocity from '../components/reactbits/ScrollVelocity';
import ScrollSection, { KineticBar } from '../components/ScrollSection';
import { generatePracticeChallenges } from '../lib/gemini';
import type { PracticeChallenge, SessionPhoto, UserPreferences } from '../types';

interface PracticeScreenProps {
  photos: SessionPhoto[];
  preferences: UserPreferences;
  challenges: PracticeChallenge[];
  onSetChallenges: (next: PracticeChallenge[]) => void;
  onStartDrillInStudio: (challenge: PracticeChallenge) => void;
}

const DRILL_PILLARS = [
  {
    index: '01',
    title: 'Read the key light first',
    desc: 'Spot backlight and harsh overhead shadows before lifting the camera so skin tones stay clean.',
    icon: <Sun className="h-4.5 w-4.5 text-[#FFD9A0]" aria-hidden="true" />,
  },
  {
    index: '02',
    title: 'Lock intentional framing',
    desc: 'Place eyes on the upper third and give your subject clear breathing room along the edges.',
    icon: <Frame className="h-4.5 w-4.5 text-[#FF6B6E]" aria-hidden="true" />,
  },
  {
    index: '03',
    title: 'Control camera height',
    desc: 'Adjust eye-level, step distance, and horizon tilt deliberately instead of shooting from habit.',
    icon: <Crosshair className="h-4.5 w-4.5 text-[#EEF1F4]" aria-hidden="true" />,
  },
];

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

  const analyzedCount = useMemo(
    () => photos.filter((p) => Boolean(p.analysis)).length,
    [photos]
  );

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const next = await generatePracticeChallenges(sessionIssues, preferences);
      onSetChallenges(next);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      setError(msg || 'Could not create practice challenges right now.');
    } finally {
      setLoading(false);
    }
  };

  const incrementProgress = (id: string) => {
    onSetChallenges(
      challenges.map((c) => {
        if (c.id !== id) return c;
        return { ...c, completedCount: Math.min(c.targetCount, (c.completedCount ?? 0) + 1) };
      })
    );
  };

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[500px] opacity-60">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={0.7}
          lightSpread={0.64}
          rayLength={2.3}
          glow={0.45}
          haze={0.22}
          intensity={0.5}
          opacity={0.7}
          followMouse
          mouseInfluence={0.11}
          cursorShadow={false}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl space-y-7 px-4 pb-24 pt-6 sm:space-y-8 sm:px-6 md:pb-16 lg:pt-12">
        {/* Hero Header */}
        <ScrollSection y={18}>
          <div className="flex flex-col justify-between gap-5 border-b border-white/10 pb-6 sm:flex-row sm:flex-wrap sm:items-end sm:gap-6 sm:pb-7">
            <div>
              <p className="text-xs font-medium text-[#FFD9A0]">
                {preferences.shootingMode} · {preferences.skillLevel}
                {analyzedCount > 0
                  ? ` · Built from ${analyzedCount} analyzed frame${analyzedCount === 1 ? '' : 's'}`
                  : ''}
              </p>
              <SplitText
                text="Practice drills"
                tag="h1"
                splitType="words"
                delay={40}
                className="font-display mt-1.5 text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl"
              />
              <p className="mt-2 max-w-[60ch] text-sm leading-relaxed text-[#9AA4AE] sm:text-base">
                {sessionIssues.length > 0
                  ? `Three focused camera assignments tuned directly to the lighting and framing habits spotted in your session.`
                  : `Tailored ${preferences.shootingMode.toLowerCase()} exercises for ${preferences.skillLevel.toLowerCase()} photographers — generate them now and take them straight into Studio.`}
              </p>
            </div>

            <Magnet padding={36} magnetStrength={4.5} wrapperClassName="w-full sm:w-auto">
              <ClickSpark sparkColor="#FFD9A0" sparkCount={10} sparkRadius={30} className="w-full sm:w-auto">
                <StarBorder
                  type="button"
                  disabled={loading}
                  onClick={handleGenerate}
                  color="#FFD9A0"
                  speed="4.5s"
                  className="w-full sm:w-auto"
                  innerClassName="min-h-[48px] w-full bg-[#C92428] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#AE1E22] disabled:opacity-55"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>
                    {loading
                      ? 'Building drills…'
                      : challenges.length > 0
                        ? 'Refresh drills'
                        : sessionIssues.length > 0
                          ? 'Generate drills from my shots'
                          : 'Generate starter drills'}
                  </span>
                </StarBorder>
              </ClickSpark>
            </Magnet>
          </div>
        </ScrollSection>

        {error && (
          <ScrollSection y={12}>
            <div className="flex items-start gap-3 rounded-xl border border-[#E5383B]/45 bg-[#E5383B]/10 p-4 text-sm text-[#EEF1F4]">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#FF6B6E]" aria-hidden="true" />
              <span>{error}</span>
            </div>
          </ScrollSection>
        )}

        {/* Shimmering darkroom skeleton while generating */}
        {loading && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <ShinyText
                dark
                text="Composing three hands-on assignments…"
                className="font-display text-base font-bold"
              />
              <span className="text-xs text-[#9AA4AE]">{preferences.shootingMode}</span>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-white/10 bg-[#13181E]/90 p-6"
                >
                  <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
                  <div className="mt-4 h-6 w-3/4 animate-pulse rounded bg-white/12" />
                  <div className="mt-3 h-3 w-full animate-pulse rounded bg-white/8" />
                  <div className="mt-2 h-3 w-5/6 animate-pulse rounded bg-white/8" />
                  <div className="mt-6 space-y-2.5 border-t border-white/10 pt-5">
                    <div className="h-3 w-full animate-pulse rounded bg-white/8" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-white/8" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-white/8" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State: Focus Pillars Preview */}
        {challenges.length === 0 && !loading && (
          <div className="space-y-8">
            <ScrollSection y={22}>
              <SpotlightCard
                spotlightColor="rgba(255, 217, 160, 0.14)"
                className="rounded-2xl border border-white/10 bg-[#13181E]/92 p-8 text-center sm:p-11"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#FFD9A0]/35 bg-[#FFD9A0]/12 text-[#FFD9A0]">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </div>
                <h2 className="font-display mt-4 text-2xl font-bold tracking-[-0.02em] text-[#EEF1F4]">
                  Three camera drills, tuned to your habits
                </h2>
                <p className="mx-auto mt-2.5 max-w-[54ch] text-sm leading-relaxed text-[#9AA4AE]">
                  {sessionIssues.length > 0
                    ? 'AAKSHA noted your most frequent lighting and framing fixes this session. Generate 3 custom assignments and pin them directly inside Studio.'
                    : 'Generate 3 starter exercises for your shooting mode right now, or analyze a photo first for feedback-matched drills.'}
                </p>
              </SpotlightCard>
            </ScrollSection>

            <div className="grid gap-5 md:grid-cols-3">
              {DRILL_PILLARS.map((pillar, idx) => (
                <ScrollSection key={pillar.index} delay={0.07 * idx} y={24}>
                  <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="h-full rounded-xl">
                    <SpotlightCard
                      spotlightColor="rgba(255, 217, 160, 0.12)"
                      className="h-full rounded-xl border border-white/10 bg-[#13181E]/90 p-6 transition-colors hover:border-white/25"
                    >
                      <div className="flex items-center justify-between text-xs tabular-nums text-[#9AA4AE]">
                        <span className="font-semibold text-[#FFD9A0]">{pillar.index}</span>
                        {pillar.icon}
                      </div>
                      <h3 className="font-display mt-4 text-lg font-bold text-[#EEF1F4]">
                        {pillar.title}
                      </h3>
                      <p className="mt-2 text-sm leading-relaxed text-[#9AA4AE]">{pillar.desc}</p>
                    </SpotlightCard>
                  </GlareHover>
                </ScrollSection>
              ))}
            </div>
          </div>
        )}

        {/* Active Generated Drills Deck */}
        {challenges.length > 0 && !loading && (
          <div className="grid gap-6 md:grid-cols-3">
            {challenges.map((challenge, idx) => {
              const done = challenge.completedCount ?? 0;
              const isFinished = done >= challenge.targetCount;
              const pct = challenge.targetCount > 0 ? (done / challenge.targetCount) * 100 : 0;

              return (
                <ScrollSection key={challenge.id} delay={0.08 * idx} y={28} className="h-full">
                  <TiltedCard
                    captionText={challenge.title}
                    rotateAmplitude={7}
                    scaleOnHover={1.02}
                    glare={0.42}
                    glareColor="#FFD9A0"
                    radius={14}
                    intro
                    introDelay={idx * 90}
                    className="h-full w-full"
                  >
                    <SpotlightCard
                      spotlightColor={
                        isFinished ? 'rgba(52, 211, 153, 0.16)' : 'rgba(255, 217, 160, 0.14)'
                      }
                      className={`flex h-full w-full flex-col justify-between rounded-[14px] border p-6 transition-colors ${
                        isFinished
                          ? 'border-[#34D399]/50 bg-[#131C1A]'
                          : 'border-white/10 bg-[#13181E]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums text-[#9AA4AE]">
                          <span className="font-semibold text-[#FFD9A0]">
                            0{idx + 1} · {challenge.targetSkill}
                          </span>
                          <span className={isFinished ? 'font-semibold text-[#6EE7B7]' : 'text-[#C6CED6]'}>
                            {done}/{challenge.targetCount} frames
                          </span>
                        </div>

                        <div className="mt-2.5">
                          <KineticBar
                            percent={pct}
                            barClassName={
                              isFinished
                                ? 'bg-[#34D399]'
                                : 'bg-gradient-to-r from-[#E5383B] to-[#FFD9A0]'
                            }
                            delay={0.08 * idx}
                          />
                        </div>

                        <h2 className="font-display mt-4 text-lg font-bold leading-snug text-[#EEF1F4]">
                          {challenge.title}
                        </h2>

                        <p className="mt-2 text-sm leading-relaxed text-[#9AA4AE]">
                          {challenge.brief}
                        </p>

                        <ol className="mt-4 space-y-2.5 border-t border-white/10 pt-4 text-sm text-[#D8E0E8]">
                          {challenge.steps.map((step, sIdx) => (
                            <motion.li
                              key={sIdx}
                              whileHover={{ x: 4 }}
                              transition={{ duration: 0.15 }}
                              className="flex items-start gap-2.5"
                            >
                              <span className="font-semibold tabular-nums text-[#FF6B6E]">
                                {sIdx + 1}.
                              </span>
                              <span>{step}</span>
                            </motion.li>
                          ))}
                        </ol>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-4">
                        <button
                          type="button"
                          onClick={() => onStartDrillInStudio(challenge)}
                          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#C92428] px-3.5 py-2 text-xs font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#AE1E22]"
                        >
                          <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Practice in Studio</span>
                        </button>

                        <ClickSpark sparkColor="#6EE7B7" sparkCount={8} sparkRadius={22}>
                          <button
                            type="button"
                            disabled={isFinished}
                            onClick={() => incrementProgress(challenge.id)}
                            className={`inline-flex min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                              isFinished
                                ? 'border-[#34D399]/50 bg-[#34D399]/15 text-[#6EE7B7]'
                                : 'border-white/15 bg-white/[0.04] text-[#EEF1F4] hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/[0.1]'
                            }`}
                          >
                            {isFinished ? (
                              <>
                                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Done</span>
                              </>
                            ) : (
                              <span>+1 frame</span>
                            )}
                          </button>
                        </ClickSpark>
                      </div>
                    </SpotlightCard>
                  </TiltedCard>
                </ScrollSection>
              );
            })}
          </div>
        )}

        <div className="mt-10 border-y border-white/8 py-2 opacity-75">
          <ScrollVelocity
            texts={['Shoot intentionally · Pin drills in Studio · Track every frame ·']}
            velocity={30}
            className="font-display text-2xl font-bold tracking-[-0.02em] text-white/20 sm:text-3xl"
          />
        </div>
      </div>
    </main>
  );
};

export default PracticeScreen;
