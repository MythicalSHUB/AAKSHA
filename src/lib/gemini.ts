import type {
  CompareAnalysisResult,
  FollowUpMessage,
  LiveCoachTip,
  PhotoAnalysisResult,
  PracticeChallenge,
  UserPreferences,
} from '../types';

/**
 * Downscales any image data URL to a compact JPEG specifically for fast Gemini API transfer
 * (~40-70KB instead of 400KB+), while keeping the crisp full-resolution image in local state for display.
 */
async function downscaleForInference(dataUrl: string, maxDim = 640, quality = 0.72): Promise<string> {
  if (typeof document === 'undefined') return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

async function postJson<T>(url: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You appear to be offline. Reconnect to analyze photos with AAKSHA.');
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  const rawText = await res.text();
  let data: unknown = null;
  try {
    data = rawText ? (JSON.parse(rawText) as unknown) : null;
  } catch {
    data = null;
  }

  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;

  if (!res.ok) {
    const serverError = typeof record?.error === 'string' ? record.error : undefined;
    throw new Error(serverError || `Request failed (${res.status}). Please tap Retry.`);
  }
  if (!record) {
    throw new Error('The coaching server returned an empty response. Wait a moment and tap Retry.');
  }
  return record as unknown as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidAnalysis(val: unknown): val is PhotoAnalysisResult {
  if (!isRecord(val)) return false;
  return Boolean(
    isRecord(val.scene) &&
      typeof val.scene.summary === 'string' &&
      typeof val.topFix === 'string' &&
      isRecord(val.lighting) &&
      typeof val.lighting.score === 'number' &&
      isRecord(val.composition) &&
      typeof val.composition.score === 'number' &&
      isRecord(val.composition.subjectBox) &&
      isRecord(val.camera) &&
      isRecord(val.pose) &&
      typeof val.pose.applicable === 'boolean'
  );
}

export async function analyzePhoto(
  imageDataUrl: string,
  preferences: UserPreferences,
  signal?: AbortSignal
): Promise<PhotoAnalysisResult> {
  const compactImage = await downscaleForInference(imageDataUrl, 640, 0.72);
  const result = await postJson<PhotoAnalysisResult>(
    '/api/coach/analyze',
    { image: compactImage, preferences },
    signal
  );
  if (!isValidAnalysis(result)) {
    throw new Error('Analysis response had an unexpected format. Please retry.');
  }
  return result;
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
  const compactImage = await downscaleForInference(imageDataUrl, 512, 0.7);
  const res = await postJson<{ answer: string }>('/api/coach/followup', {
    image: compactImage,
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
  const [compactBefore, compactAfter] = await Promise.all([
    downscaleForInference(beforeImage, 576, 0.7),
    downscaleForInference(afterImage, 576, 0.7),
  ]);
  return postJson<CompareAnalysisResult>('/api/coach/compare', {
    beforeImage: compactBefore,
    afterImage: compactAfter,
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

export async function clearServerSessionCache(): Promise<void> {
  try {
    await fetch('/api/coach/clear', { method: 'POST' });
  } catch {
    // Best-effort clear
  }
}
