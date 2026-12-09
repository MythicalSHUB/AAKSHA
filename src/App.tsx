import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import TopBar from './components/TopBar';
import MobileBottomNav from './components/MobileBottomNav';
import PrivacyModal from './components/PrivacyModal';
import LandingScreen from './screens/LandingScreen';
import { analyzePhoto, askFollowUpQuestion, clearServerSessionCache } from './lib/gemini';
import { imageUrlToDataUrl, type SamplePhotoAsset } from './lib/samples';
import {
  DEFAULT_PREFERENCES,
  type AppScreen,
  type PracticeChallenge,
  type SessionPhoto,
  type ShootingMode,
  type UserPreferences,
} from './types';

const SetupScreen = lazy(() => import('./screens/SetupScreen'));
const StudioScreen = lazy(() => import('./screens/StudioScreen'));
const AnalysisScreen = lazy(() => import('./screens/AnalysisScreen'));
const CompareScreen = lazy(() => import('./screens/CompareScreen'));
const PracticeScreen = lazy(() => import('./screens/PracticeScreen'));

const SCREEN_TITLES: Record<AppScreen, string> = {
  landing: 'Home',
  setup: 'Camera calibration setup',
  studio: 'Live camera studio',
  analysis: 'Photo analysis and markup',
  compare: 'Before and after comparison',
  practice: 'Guided practice drills',
};

const PREFS_STORAGE_KEY = 'aaksha_prefs_v1';

function loadStoredPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export default function App() {
  const [preferences, setPreferences] = useState<UserPreferences>(loadStoredPreferences);
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('landing');
  const [photos, setPhotos] = useState<SessionPhoto[]>([]);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const [analyzingId, setAnalyzingId] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string>('');
  const [pinnedTips, setPinnedTips] = useState<string[]>([]);
  const [practiceChallenges, setPracticeChallenges] = useState<PracticeChallenge[]>([]);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [liveCoachActive, setLiveCoachActive] = useState(false);

  const analyzeAbortRef = useRef<AbortController | null>(null);

  // Persist user preferences in localStorage only (never photos)
  useEffect(() => {
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(preferences));
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }, [preferences]);

  const updatePreferences = useCallback((patch: Partial<UserPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  }, []);

  const runAnalysisForPhoto = useCallback(
    async (photo: SessionPhoto, prefsSnapshot: UserPreferences) => {
      analyzeAbortRef.current?.abort();
      const controller = new AbortController();
      analyzeAbortRef.current = controller;

      setAnalyzingId(photo.id);
      setAnalysisError('');

      try {
        const result = await analyzePhoto(photo.dataUrl, prefsSnapshot, controller.signal);
        if (controller.signal.aborted) return;
        setPhotos((prev) =>
          prev.map((item) => (item.id === photo.id ? { ...item, analysis: result } : item))
        );
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') return;
        const msg = err instanceof Error ? err.message : '';
        setAnalysisError(msg || 'Could not analyze this photograph. Please retry.');
      } finally {
        if (!controller.signal.aborted) {
          setAnalyzingId((curr) => (curr === photo.id ? null : curr));
        }
      }
    },
    []
  );

  const handleCapturePhoto = useCallback(
    (dataUrl: string, label: string, modeOverride?: ShootingMode) => {
      const effectiveMode = modeOverride || preferences.shootingMode;
      const nextPrefs = modeOverride ? { ...preferences, shootingMode: modeOverride } : preferences;
      if (modeOverride) {
        setPreferences(nextPrefs);
      }

      const newPhoto: SessionPhoto = {
        id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        dataUrl,
        mimeType: 'image/jpeg',
        label,
        mode: effectiveMode,
        createdAt: Date.now(),
        followUps: [],
      };

      setPhotos((prev) => [...prev, newPhoto]);
      setActivePhotoId(newPhoto.id);
      setCurrentScreen('analysis');
      runAnalysisForPhoto(newPhoto, nextPrefs);
    },
    [preferences, runAnalysisForPhoto]
  );

  const handleSelectSample = useCallback(
    async (sample: SamplePhotoAsset) => {
      try {
        const dataUrl = await imageUrlToDataUrl(sample.url, 1280);
        handleCapturePhoto(dataUrl, sample.title, sample.mode);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : '';
        setAnalysisError(msg || 'Could not load the sample image.');
        setCurrentScreen('analysis');
      }
    },
    [handleCapturePhoto]
  );

  const handleAskFollowUp = useCallback(
    async (photo: SessionPhoto, question: string) => {
      setPhotos((prev) =>
        prev.map((item) =>
          item.id === photo.id
            ? { ...item, followUps: [...item.followUps, { role: 'user', text: question }] }
            : item
        )
      );

      const answer = await askFollowUpQuestion(
        photo.dataUrl,
        question,
        photo.analysis,
        photo.followUps,
        preferences
      );

      setPhotos((prev) =>
        prev.map((item) =>
          item.id === photo.id
            ? { ...item, followUps: [...item.followUps, { role: 'coach', text: answer }] }
            : item
        )
      );
    },
    [preferences]
  );

  const handleClearSession = useCallback(async () => {
    analyzeAbortRef.current?.abort();
    setPhotos([]);
    setActivePhotoId(null);
    setAnalyzingId(null);
    setAnalysisError('');
    setPinnedTips([]);
    setPracticeChallenges([]);
    setPreferences(DEFAULT_PREFERENCES);
    try {
      window.localStorage.removeItem(PREFS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    setCurrentScreen('landing');
    await clearServerSessionCache();
  }, []);

  const handleOpenCameraFlow = useCallback(() => {
    if (!preferences.setupCompleted || !preferences.consentGiven) {
      setCurrentScreen('setup');
    } else {
      setCurrentScreen('studio');
    }
  }, [preferences.consentGiven, preferences.setupCompleted]);

  // Reset scroll position when switching screens so navigating from the landing story starts at top
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [currentScreen]);

  const activePhoto = photos.find((p) => p.id === activePhotoId) || photos[photos.length - 1] || null;
  const isLanding = currentScreen === 'landing';

  return (
    <div className="min-h-screen bg-[#0E1114] text-[#EEF1F4] selection:bg-[#C92428]/40 selection:text-white">
      <div aria-hidden={privacyOpen || undefined}>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#C92428] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
        >
          Skip to main content
        </a>

        <div role="status" aria-live="polite" className="sr-only">
          {`AAKSHA: ${SCREEN_TITLES[currentScreen]}`}
        </div>

        <TopBar
          currentScreen={currentScreen}
          onNavigate={setCurrentScreen}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          darkSurface={true}
          isLanding={isLanding}
          hasAnalysis={Boolean(activePhoto?.analysis)}
          canCompare={photos.length >= 2}
        />

        <div id="main-content" tabIndex={-1} className="outline-none">
          <Suspense
            fallback={
              <div
                role="status"
                aria-live="polite"
                className="flex min-h-[60vh] items-center justify-center bg-[#0E1114] px-6 text-sm text-[#A8B2BC]"
              >
                Loading workspace…
              </div>
            }
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={currentScreen}
                initial={isLanding ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              >
                {currentScreen === 'landing' && (
                  <LandingScreen
                    setupCompleted={preferences.setupCompleted}
                    onOpenCamera={handleOpenCameraFlow}
                    onSelectSample={handleSelectSample}
                    onOpenSetup={() => setCurrentScreen('setup')}
                    onSelectModeForSetup={(mode) => {
                      updatePreferences({ shootingMode: mode });
                      setCurrentScreen('setup');
                    }}
                    onOpenPractice={() => setCurrentScreen('practice')}
                  />
                )}

                {currentScreen === 'setup' && (
                  <SetupScreen
                    preferences={preferences}
                    onChangePreferences={updatePreferences}
                    onComplete={() => {
                      updatePreferences({ setupCompleted: true });
                      setCurrentScreen('studio');
                    }}
                  />
                )}

                {currentScreen === 'studio' && (
                  <StudioScreen
                    preferences={preferences}
                    onChangePreferences={updatePreferences}
                    onCapturePhoto={handleCapturePhoto}
                    onSelectSample={handleSelectSample}
                    pinnedTips={pinnedTips}
                    onClearPinnedTips={() => setPinnedTips([])}
                    onCameraActiveChange={setCameraActive}
                    onLiveCoachActiveChange={setLiveCoachActive}
                  />
                )}

                {currentScreen === 'analysis' && (
                  <AnalysisScreen
                    photos={photos}
                    activePhoto={activePhoto}
                    isAnalyzing={Boolean(activePhoto && analyzingId === activePhoto.id)}
                    analysisError={analysisError}
                    onSelectPhoto={(id) => {
                      setActivePhotoId(id);
                      setAnalysisError('');
                    }}
                    onRetryAnalysis={(photo) => runAnalysisForPhoto(photo, preferences)}
                    onRetakeWithTips={(tips) => {
                      setPinnedTips(tips);
                      setCurrentScreen('studio');
                    }}
                    onAskFollowUp={handleAskFollowUp}
                    onGoToStudio={handleOpenCameraFlow}
                    onGoToCompare={() => setCurrentScreen('compare')}
                    onSelectSample={handleSelectSample}
                  />
                )}

                {currentScreen === 'compare' && (
                  <CompareScreen
                    photos={photos}
                    preferences={preferences}
                    onGoToStudio={handleOpenCameraFlow}
                  />
                )}

                {currentScreen === 'practice' && (
                  <PracticeScreen
                    photos={photos}
                    preferences={preferences}
                    challenges={practiceChallenges}
                    onSetChallenges={setPracticeChallenges}
                    onStartDrillInStudio={(challenge) => {
                      setPinnedTips([challenge.title, challenge.steps[0]].filter(Boolean));
                      setCurrentScreen('studio');
                    }}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </div>

        <MobileBottomNav currentScreen={currentScreen} onNavigate={setCurrentScreen} />
      </div>

      <PrivacyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        onClearSession={handleClearSession}
        photoCount={photos.length}
        cameraActive={cameraActive}
        liveCoachActive={liveCoachActive}
      />
    </div>
  );
}
