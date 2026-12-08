import type {
  CompareAnalysisResult,
  FollowUpMessage,
  LiveCoachTip,
  PhotoAnalysisResult,
  PracticeChallenge,
  UserPreferences,
} from '../types';

async function postJson<T>(url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('You appear to be offline. Reconnect to analyze photos with AAKSHA.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status}). Please try again.`);
  }
  return data as T;
}

function isValidAnalysis(val: any): val is PhotoAnalysisResult {
  return Boolean(
    val &&
      typeof val === 'object' &&
      val.scene &&
      typeof val.scene.summary === 'string' &&
      typeof val.topFix === 'string' &&
      val.lighting &&
      typeof val.lighting.score === 'number' &&
      val.composition &&
      typeof val.composition.score === 'number' &&
      val.composition.subjectBox &&
      val.camera &&
      val.pose &&
      typeof val.pose.applicable === 'boolean'
  );
}

export async function analyzePhoto(
  imageDataUrl: string,
  preferences: UserPreferences,
  signal?: AbortSignal
): Promise<PhotoAnalysisResult> {
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await postJson<PhotoAnalysisResult>(
        '/api/coach/analyze',
        { image: imageDataUrl, preferences },
        signal
      );
      if (!isValidAnalysis(result)) {
        throw new Error('Analysis response had an unexpected format.');
      }
      return result;
    } catch (err: any) {
      if (err?.name === 'AbortError') throw err;
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }
  throw lastError || new Error('Could not complete photo analysis. Please retry.');
}

export async function fetchLiveCoachTip(
  frameDataUrl: string,
  preferences: UserPreferences,
  previousTip?: string,
  signal?: AbortSignal
): Promise<LiveCoachTip> {
  return postJson<LiveCoachTip>(
    '/api/coach/live-tip',
    { image: frameDataUrl, preferences, previousTip },
    signal
  );
}

export async function askFollowUpQuestion(
  imageDataUrl: string,
  question: string,
  analysis: PhotoAnalysisResult | undefined,
  history: FollowUpMessage[],
  preferences: UserPreferences
): Promise<string> {
  const res = await postJson<{ answer: string }>('/api/coach/followup', {
    image: imageDataUrl,
    question,
    analysis,
    history,
    preferences,
  });
  return res.answer;
}

export async function comparePhotos(
  beforeImage: string,
  afterImage: string,
  preferences: UserPreferences
): Promise<CompareAnalysisResult> {
  return postJson<CompareAnalysisResult>('/api/coach/compare', {
    beforeImage,
    afterImage,
    preferences,
  });
}

export async function generatePracticeChallenges(
  issues: string[],
  preferences: UserPreferences
): Promise<PracticeChallenge[]> {
  const res = await postJson<{ challenges: PracticeChallenge[] }>('/api/coach/practice', {
    issues,
    preferences,
  });
  return res.challenges;
}
