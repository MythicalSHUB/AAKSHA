import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Aperture,
  Building2,
  Camera,
  Check,
  Compass,
  Package,
  ShieldCheck,
  Sliders,
  Smile,
  User,
  Users,
  Utensils,
  Volume2,
} from 'lucide-react';
import { LightRays } from '../components/reactbits/LightRays';
import SplitText from '../components/reactbits/SplitText';
import GlareHover from '../components/reactbits/GlareHover';
import Stepper, { Step } from '../components/reactbits/Stepper';
import ElasticSlider from '../components/reactbits/ElasticSlider';
import ScrollSection from '../components/ScrollSection';
import type {
  CoachLanguage,
  ShootingMode,
  SkillLevel,
  UserPreferences,
  VisualStyle,
} from '../types';

interface SetupScreenProps {
  preferences: UserPreferences;
  onChangePreferences: (patch: Partial<UserPreferences>) => void;
  onComplete: () => void;
}

const SHOOTING_MODES: { id: ShootingMode; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'Portrait', label: 'Portrait', hint: 'One person, window or outdoor light', icon: <User className="h-5 w-5" /> },
  { id: 'Group', label: 'Group', hint: 'Friends, family, balanced spacing', icon: <Users className="h-5 w-5" /> },
  { id: 'Selfie', label: 'Selfie', hint: 'Arm-length angle and light direction', icon: <Smile className="h-5 w-5" /> },
  { id: 'Food', label: 'Food', hint: 'Tabletop angle, clutter, side light', icon: <Utensils className="h-5 w-5" /> },
  { id: 'Product', label: 'Product', hint: 'Clean background and reflections', icon: <Package className="h-5 w-5" /> },
  { id: 'Travel/Landscape', label: 'Travel & landscape', hint: 'Level horizon and foreground depth', icon: <Compass className="h-5 w-5" /> },
  { id: 'Street', label: 'Street', hint: 'Timing, geometry, and visual layers', icon: <Building2 className="h-5 w-5" /> },
];

const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Hobbyist', 'Enthusiast'];

const SKILL_EXAMPLES: Record<SkillLevel, { summary: string; sampleTip: string }> = {
  Beginner: {
    summary: 'Plain everyday language with concrete physical cues — no camera jargon.',
    sampleTip: '"Turn slightly toward the window and step one pace left so the bright door is not right behind your head."',
  },
  Hobbyist: {
    summary: 'Practical photography terms with clear context on light, composition, and perspective.',
    sampleTip: '"Rotate 45° for softer window side light, place the eyes on the upper third, and tap to meter on the face."',
  },
  Enthusiast: {
    summary: 'Direct peer-level craft notes referencing exposure compensation, focal compression, and key-to-fill ratios.',
    sampleTip: '"Shift into 45° short lighting, dial -0.3 EV to preserve window highlights, and step back to compress the doorway."',
  },
};

const STYLES: { id: VisualStyle; desc: string; swatch: string }[] = [
  {
    id: 'Natural',
    desc: 'True-to-life light and clean framing',
    swatch: 'from-[#3B444E] via-[#262D35] to-[#171B20]',
  },
  {
    id: 'Bright & airy',
    desc: 'Open shadows and soft luminous tones',
    swatch: 'from-[#D8E1EA] via-[#9BA7B4] to-[#525D68]',
  },
  {
    id: 'Moody',
    desc: 'Directional shadows and richer contrast',
    swatch: 'from-[#FFD9A0]/45 via-[#1C2126] to-[#080A0C]',
  },
  {
    id: 'Candid',
    desc: 'Unposed motion and documentary timing',
    swatch: 'from-[#E5383B]/45 via-[#252B31] to-[#11151A]',
  },
];

const LANGUAGES: { id: CoachLanguage; native: string }[] = [
  { id: 'English', native: 'English' },
  { id: 'Hindi', native: 'हिन्दी (Hindi)' },
  { id: 'Marathi', native: 'मराठी (Marathi)' },
];

export const SetupScreen: React.FC<SetupScreenProps> = ({
  preferences,
  onChangePreferences,
  onComplete,
}) => {
  const skillIndex = Math.max(0, SKILL_LEVELS.indexOf(preferences.skillLevel));

  return (
    <main className="relative min-h-[calc(100vh-4rem)] overflow-x-clip bg-[#0E1114] text-[#EEF1F4]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[480px] opacity-60">
        <LightRays
          raysOrigin="top-center"
          raysColor="#FFD9A0"
          raysSpeed={0.65}
          lightSpread={0.62}
          rayLength={2.2}
          glow={0.44}
          haze={0.2}
          intensity={0.48}
          opacity={0.68}
          followMouse
          mouseInfluence={0.1}
          cursorShadow={false}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-4xl px-4 pb-24 pt-6 sm:px-6 md:pb-16 lg:pt-12">
        <ScrollSection y={18} className="mb-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#FFD9A0]">Camera calibration</p>
              <SplitText
                text="Set up your coaching session"
                tag="h1"
                splitType="words"
                delay={38}
                className="font-display mt-1.5 text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl"
              />
              <p className="mt-2 max-w-[62ch] text-sm text-[#9AA4AE] sm:text-base">
                Your preferences stay in this browser&apos;s local storage and shape how AAKSHA
                reads light, framing, and pose on every frame.
              </p>
            </div>
          </div>

          {/* Clean unboxed live calibration readout */}
          <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-white/10 py-3 text-xs text-[#9AA4AE]">
            <span className="font-semibold text-[#EEF1F4]">{preferences.shootingMode}</span>
            <span aria-hidden="true">·</span>
            <span>{preferences.skillLevel}</span>
            <span aria-hidden="true">·</span>
            <span>{preferences.style}</span>
            <span aria-hidden="true">·</span>
            <span>{preferences.language}</span>
          </div>
        </ScrollSection>

        <ScrollSection delay={0.08} y={24}>
          <Stepper
            initialStep={1}
            stepTitles={['Privacy', 'Subject', 'Skill', 'Style']}
            canProceed={(step) => (step === 1 ? preferences.consentGiven : true)}
            backButtonText="Previous"
            nextButtonText="Continue"
            completeButtonText="Open Studio"
            onFinalStepCompleted={onComplete}
          >
            {/* Step 1: Privacy & consent */}
            <Step>
              <div className="space-y-5">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#FFD9A0]/35 bg-[#FFD9A0]/10 text-[#FFD9A0]">
                    <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[#EEF1F4]">
                      Camera privacy & consent
                    </h2>
                    <p className="mt-1 text-sm leading-relaxed text-[#9AA4AE]">
                      Before requesting camera access, here is exactly how AAKSHA handles your
                      frames:
                    </p>
                  </div>
                </div>

                <ul className="space-y-3 border-y border-white/10 py-4 text-sm text-[#C6CED6]">
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFD9A0]" aria-hidden="true" />
                    <span>
                      The camera turns on only while you are on the Studio screen and shuts off as
                      soon as you leave it.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFD9A0]" aria-hidden="true" />
                    <span>
                      Captured photos stay in browser memory for your current session and disappear
                      when you close the tab or tap Clear session.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFD9A0]" aria-hidden="true" />
                    <span>
                      Frames are sent to Gemini solely to generate your coaching feedback and are
                      never stored or uploaded to any other server.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#FFD9A0]" aria-hidden="true" />
                    <span>Camera permission is requested only after you agree below.</span>
                  </li>
                </ul>

                <GlareHover glareColor="#FFD9A0" glareOpacity={0.14} className="rounded-xl">
                  <label
                    className={`flex min-h-[54px] cursor-pointer items-start gap-3.5 rounded-xl border p-4 transition-colors ${
                      preferences.consentGiven
                        ? 'border-[#E5383B]/65 bg-[#E5383B]/10'
                        : 'border-white/12 bg-[#0E1114]/70 hover:border-white/25'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={preferences.consentGiven}
                      onChange={(e) => onChangePreferences({ consentGiven: e.target.checked })}
                      className="mt-0.5 h-5 w-5 shrink-0 accent-[#E5383B]"
                    />
                    <span className="text-sm font-medium text-[#EEF1F4]">
                      I understand and agree to use the camera and send frames to Gemini for
                      real-time photography coaching.
                    </span>
                  </label>
                </GlareHover>

                <label className="flex min-h-[54px] cursor-pointer items-start gap-3.5 rounded-xl border border-white/10 bg-[#0E1114]/45 p-4 transition-colors hover:border-white/22">
                  <input
                    type="checkbox"
                    checked={preferences.voiceTipsEnabled}
                    onChange={(e) => onChangePreferences({ voiceTipsEnabled: e.target.checked })}
                    className="mt-0.5 h-5 w-5 shrink-0 accent-[#FFD9A0]"
                  />
                  <div className="text-sm">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#EEF1F4]">
                      <Volume2 className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                      <span>Speak Live coach tips aloud (optional)</span>
                    </span>
                    <p className="mt-1 text-xs text-[#9AA4AE]">
                      Uses your browser&apos;s built-in speech voice so you can keep looking at the
                      viewfinder. No microphone recording required.
                    </p>
                  </div>
                </label>

                {!preferences.consentGiven && (
                  <p className="text-xs text-[#FF6B6E]">
                    Confirm the privacy agreement above to continue to step 2.
                  </p>
                )}
              </div>
            </Step>

            {/* Step 2: What are you shooting */}
            <Step>
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#EEF1F4]">
                    What are you shooting right now?
                  </h2>
                  <p className="mt-1 text-sm text-[#9AA4AE]">
                    You can switch modes anytime from the Studio viewfinder bar.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {SHOOTING_MODES.map((mode) => {
                    const selected = preferences.shootingMode === mode.id;
                    return (
                      <GlareHover
                        key={mode.id}
                        glareColor="#FFD9A0"
                        glareOpacity={0.14}
                        className="rounded-xl"
                      >
                        <motion.button
                          type="button"
                          aria-pressed={selected}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.985 }}
                          onClick={() => onChangePreferences({ shootingMode: mode.id })}
                          className={`relative flex min-h-[62px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-colors ${
                            selected
                              ? 'border-[#E5383B] bg-[#E5383B]/14 text-[#EEF1F4]'
                              : 'border-white/10 bg-[#0E1114]/70 text-[#EEF1F4] hover:border-white/25'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors ${
                              selected
                                ? 'bg-[#E5383B] text-white'
                                : 'bg-white/[0.06] text-[#C6CED6]'
                            }`}
                            aria-hidden="true"
                          >
                            {mode.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-semibold">{mode.label}</span>
                            <span className="block truncate text-xs text-[#9AA4AE]">
                              {mode.hint}
                            </span>
                          </span>
                          {selected && (
                            <Check
                              className="h-4 w-4 shrink-0 text-[#FFD9A0]"
                              aria-hidden="true"
                            />
                          )}
                        </motion.button>
                      </GlareHover>
                    );
                  })}
                </div>
              </div>
            </Step>

            {/* Step 3: Skill level (ElasticSlider) */}
            <Step>
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#EEF1F4]">
                    Choose your coaching vocabulary
                  </h2>
                  <p className="mt-1 text-sm text-[#9AA4AE]">
                    Slide between plain-language tips and technical camera craft notes.
                  </p>
                </div>

                <div className="pt-2">
                  <ElasticSlider
                    value={skillIndex}
                    startingValue={0}
                    maxValue={2}
                    isStepped
                    stepSize={1}
                    labels={SKILL_LEVELS}
                    leftIcon={<Camera className="h-5 w-5" />}
                    rightIcon={<Aperture className="h-5 w-5" />}
                    onChange={(val) => {
                      const chosen = SKILL_LEVELS[val] || 'Beginner';
                      onChangePreferences({ skillLevel: chosen });
                    }}
                  />
                </div>

                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0E1114]/80 p-5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#FFD9A0]">
                    <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{preferences.skillLevel} feedback preview</span>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={preferences.skillLevel}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <p className="mt-2 text-sm text-[#9AA4AE]">
                        {SKILL_EXAMPLES[preferences.skillLevel].summary}
                      </p>
                      <p className="font-hand mt-3.5 text-lg font-bold leading-snug text-[#FF7B7E]">
                        {SKILL_EXAMPLES[preferences.skillLevel].sampleTip}
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </Step>

            {/* Step 4: Style & Language */}
            <Step>
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#EEF1F4]">
                    Look and coaching language
                  </h2>
                  <p className="mt-1 text-sm text-[#9AA4AE]">
                    Pick the visual feel you aim for and the language for written and spoken notes.
                  </p>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-[#EEF1F4]">Preferred look</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {STYLES.map((st) => {
                      const selected = preferences.style === st.id;
                      return (
                        <GlareHover
                          key={st.id}
                          glareColor="#FFD9A0"
                          glareOpacity={0.14}
                          className="rounded-xl"
                        >
                          <motion.button
                            type="button"
                            aria-pressed={selected}
                            whileHover={{ y: -2 }}
                            whileTap={{ scale: 0.985 }}
                            onClick={() => onChangePreferences({ style: st.id })}
                            className={`flex min-h-[68px] w-full items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-colors ${
                              selected
                                ? 'border-[#E5383B] bg-[#E5383B]/14 text-[#EEF1F4]'
                                : 'border-white/10 bg-[#0E1114]/70 text-[#EEF1F4] hover:border-white/25'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`h-10 w-10 shrink-0 rounded-lg border border-white/15 bg-gradient-to-br ${st.swatch}`}
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block text-sm font-semibold">{st.id}</span>
                              <span className="mt-0.5 block text-xs text-[#9AA4AE]">
                                {st.desc}
                              </span>
                            </span>
                          </motion.button>
                        </GlareHover>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="mb-3 text-sm font-semibold text-[#EEF1F4]">Coaching language</h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                    {LANGUAGES.map((lang) => {
                      const selected = preferences.language === lang.id;
                      return (
                        <motion.button
                          key={lang.id}
                          type="button"
                          aria-pressed={selected}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => onChangePreferences({ language: lang.id })}
                          className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition-colors ${
                            selected
                              ? 'border-[#C92428] bg-[#C92428] text-white shadow-[0_10px_24px_-10px_rgba(201,36,40,0.75)]'
                              : 'border-white/10 bg-[#0E1114]/70 text-[#EEF1F4] hover:border-white/28'
                          }`}
                        >
                          {lang.native}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </Step>
          </Stepper>
        </ScrollSection>
      </div>
    </main>
  );
};

export default SetupScreen;
