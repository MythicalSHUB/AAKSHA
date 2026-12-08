import React from 'react';
import {
  Camera,
  Compass,
  Package,
  ShieldCheck,
  Smile,
  User,
  Users,
  Utensils,
  Volume2,
  Building2,
  Aperture,
  Sliders,
} from 'lucide-react';
import Stepper, { Step } from '../components/reactbits/Stepper';
import ElasticSlider from '../components/reactbits/ElasticSlider';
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

const STYLES: { id: VisualStyle; desc: string }[] = [
  { id: 'Natural', desc: 'True-to-life light and clean framing' },
  { id: 'Bright & airy', desc: 'Open shadows and soft luminous tones' },
  { id: 'Moody', desc: 'Directional shadows and richer contrast' },
  { id: 'Candid', desc: 'Unposed motion and documentary timing' },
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
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-8 sm:px-6 lg:py-12">
      <div className="mx-auto max-w-3xl">
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#23272B] sm:text-3xl">
            Set up your coaching session
          </h1>
          <p className="mt-1.5 max-w-[65ch] text-sm text-[#505A63] sm:text-base">
            Your preferences stay in this browser&apos;s local storage and shape how AAKSHA talks about every shot.
          </p>
        </div>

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
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#23272B]" aria-hidden="true" />
                <div>
                  <h2 className="font-display text-xl font-semibold text-[#23272B]">
                    Camera privacy & consent
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#505A63]">
                    Before requesting camera access, here is exactly how AAKSHA handles your frames:
                  </p>
                </div>
              </div>

              <ul className="space-y-3 border-y border-[#8E98A1]/35 py-4 text-sm text-[#23272B]">
                <li>The camera turns on only while you are on the Studio screen and shuts off as soon as you leave it.</li>
                <li>Captured photos stay in browser memory for your current session and disappear when you close the tab or tap Clear session.</li>
                <li>Frames are sent to Gemini solely to generate your coaching feedback and are never stored or uploaded to any other server.</li>
                <li>Camera permission is requested only after you agree below.</li>
              </ul>

              <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-md border border-[#8E98A1]/50 bg-[#E9EEF2]/60 p-4">
                <input
                  type="checkbox"
                  checked={preferences.consentGiven}
                  onChange={(e) => onChangePreferences({ consentGiven: e.target.checked })}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#D7262E]"
                />
                <span className="text-sm font-medium text-[#23272B]">
                  I understand and agree to use the camera and send frames to Gemini for real-time photography coaching.
                </span>
              </label>

              <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-md border border-[#8E98A1]/35 bg-transparent p-4">
                <input
                  type="checkbox"
                  checked={preferences.voiceTipsEnabled}
                  onChange={(e) => onChangePreferences({ voiceTipsEnabled: e.target.checked })}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-[#23272B]"
                />
                <div className="text-sm">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#23272B]">
                    <Volume2 className="h-4 w-4 text-[#505A63]" aria-hidden="true" />
                    Speak Live coach tips aloud (optional)
                  </span>
                  <p className="mt-0.5 text-xs text-[#505A63]">
                    Uses your browser&apos;s built-in speech voice so you can keep looking at the viewfinder. No microphone recording required.
                  </p>
                </div>
              </label>

              {!preferences.consentGiven && (
                <p className="text-xs text-[#D7262E]">
                  Confirm the privacy agreement above to continue to step 2.
                </p>
              )}
            </div>
          </Step>

          {/* Step 2: What are you shooting */}
          <Step>
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#23272B]">
                  What are you shooting right now?
                </h2>
                <p className="mt-1 text-sm text-[#505A63]">
                  You can switch modes anytime from the Studio toolbar.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {SHOOTING_MODES.map((mode) => {
                  const selected = preferences.shootingMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onChangePreferences({ shootingMode: mode.id })}
                      className={`flex min-h-[56px] items-center gap-3.5 rounded-md border px-4 py-3 text-left transition-colors ${
                        selected
                          ? 'border-[#D7262E] bg-[#D7262E]/8 text-[#23272B]'
                          : 'border-[#8E98A1]/45 bg-[#E9EEF2]/40 text-[#23272B] hover:border-[#23272B]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                          selected ? 'bg-[#D7262E] text-white' : 'bg-[#DCE3E9] text-[#23272B]'
                        }`}
                        aria-hidden="true"
                      >
                        {mode.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{mode.label}</span>
                        <span className="block truncate text-xs text-[#505A63]">{mode.hint}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </Step>

          {/* Step 3: Skill level (ElasticSlider) */}
          <Step>
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#23272B]">
                  Choose your coaching vocabulary
                </h2>
                <p className="mt-1 text-sm text-[#505A63]">
                  Slide between plain-language tips and technical camera terminology.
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

              <div className="rounded-md border border-[#8E98A1]/40 bg-[#E9EEF2]/70 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#505A63]">
                  <Sliders className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{preferences.skillLevel} feedback preview</span>
                </div>
                <p className="mt-1.5 text-sm text-[#505A63]">
                  {SKILL_EXAMPLES[preferences.skillLevel].summary}
                </p>
                <p className="font-hand mt-3 text-base font-bold text-[#D7262E]">
                  {SKILL_EXAMPLES[preferences.skillLevel].sampleTip}
                </p>
              </div>
            </div>
          </Step>

          {/* Step 4: Style & Language */}
          <Step>
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#23272B]">
                  Look and coaching language
                </h2>
                <p className="mt-1 text-sm text-[#505A63]">
                  Pick the visual feel you aim for and the language for written and spoken notes.
                </p>
              </div>

              <div>
                <h3 className="mb-2.5 text-sm font-semibold text-[#23272B]">Preferred look</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  {STYLES.map((st) => {
                    const selected = preferences.style === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChangePreferences({ style: st.id })}
                        className={`min-h-[54px] rounded-md border px-4 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#D7262E] bg-[#D7262E]/8 text-[#23272B]'
                            : 'border-[#8E98A1]/45 bg-[#E9EEF2]/40 text-[#23272B] hover:border-[#23272B]'
                        }`}
                      >
                        <span className="block text-sm font-semibold">{st.id}</span>
                        <span className="mt-0.5 block text-xs text-[#505A63]">{st.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="mb-2.5 text-sm font-semibold text-[#23272B]">Coaching language</h3>
                <div className="grid grid-cols-3 gap-3">
                  {LANGUAGES.map((lang) => {
                    const selected = preferences.language === lang.id;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => onChangePreferences({ language: lang.id })}
                        className={`min-h-[48px] rounded-md border px-3 py-2.5 text-center text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#D7262E] bg-[#D7262E] text-white'
                            : 'border-[#8E98A1]/45 bg-[#E9EEF2]/40 text-[#23272B] hover:border-[#23272B]'
                        }`}
                      >
                        {lang.native}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </Step>
        </Stepper>
      </div>
    </main>
  );
};

export default SetupScreen;
