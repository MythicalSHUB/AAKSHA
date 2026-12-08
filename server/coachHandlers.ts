import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

// Fast multimodal models: gemini-4-hydrogen (LOW thinking) + gemini-3.1-flash-lite (MINIMAL zero-thinking)
export const PRIMARY_ANALYSIS_MODEL = process.env.GEMINI_PRIMARY_MODEL || 'gemini-4-hydrogen';
export const FAST_FLASH_MODEL = process.env.GEMINI_FAST_MODEL || 'gemini-3.1-flash-lite';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_IMAGE_CHARS = 7_500_000;
const MAX_QUESTION_CHARS = 1000;
const MAX_TIP_CHARS = 300;

export interface ApiHandlerResult {
  status: number;
  body: Record<string, unknown>;
  headers?: Record<string, string>;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 45;
const clientRequestLog = new Map<string, number[]>();

export function checkClientRateLimit(
  clientKey: string,
  now = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  const normalizedKey = (clientKey || 'anonymous').slice(0, 128);
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  const existing = clientRequestLog.get(normalizedKey) || [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - now) / 1000));
    clientRequestLog.set(normalizedKey, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  if (clientRequestLog.size > 500) {
    const firstKey = clientRequestLog.keys().next().value;
    if (firstKey) clientRequestLog.delete(firstKey);
  }
  clientRequestLog.set(normalizedKey, recent);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitState(): void {
  clientRequestLog.clear();
}

// Ephemeral in-memory text response cache (max 60 entries, 5-min TTL, never stores raw images or writes to disk)
const CACHE_TTL_MS = 5 * 60_000;
interface CacheEntry {
  value: any;
  expiresAt: number;
}
const analysisCache = new Map<string, CacheEntry>();
const inFlightCache = new Map<string, Promise<any>>();
let cacheEpoch = 0;

// Per-model rate-limit cooldown timestamps (ms) so a 429'd model is skipped until cooled down
const modelCooldownUntil = new Map<string, number>();
let modelRoundRobinCounter = 0;
let activePriorityRequests = 0;
let lastOutboundCallAt = 0;
let lastLiveTipAt = 0;

interface AiClientLike {
  models: {
    generateContent: (params: any) => Promise<{ text?: string }>;
  };
}

let customAiClientFactory: (() => AiClientLike) | null = null;

export function setAiClientFactoryForTests(factory: (() => AiClientLike) | null): void {
  customAiClientFactory = factory;
}

export function clearCoachRuntimeState(): void {
  cacheEpoch += 1;
  analysisCache.clear();
  inFlightCache.clear();
  modelCooldownUntil.clear();
  lastOutboundCallAt = 0;
  lastLiveTipAt = 0;
}

function cacheGet(key: string): any | undefined {
  const entry = analysisCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    analysisCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function cacheSet(key: string, value: any) {
  const now = Date.now();
  for (const [k, entry] of analysisCache.entries()) {
    if (now > entry.expiresAt) analysisCache.delete(k);
  }
  if (analysisCache.size >= 60) {
    const firstKey = analysisCache.keys().next().value;
    if (firstKey) analysisCache.delete(firstKey);
  }
  analysisCache.set(key, { value, expiresAt: now + CACHE_TTL_MS });
}

export function makeCacheKey(prefix: string, ...parts: unknown[]): string {
  const hash = crypto.createHash('sha256').update(prefix);
  for (const part of parts) {
    if (typeof part === 'string') {
      hash.update('\0s:' + part.length + ':' + part);
    } else {
      hash.update('\0j:' + JSON.stringify(part ?? null));
    }
  }
  return hash.digest('hex');
}

async function runDeduplicated<T>(key: string, work: () => Promise<T>): Promise<T> {
  const cached = cacheGet(key);
  if (cached !== undefined) {
    return cached as T;
  }
  const existing = inFlightCache.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  const startEpoch = cacheEpoch;
  const promise = work()
    .then((result) => {
      // Only cache if Clear Session was not triggered while this request was in flight
      if (cacheEpoch === startEpoch) {
        cacheSet(key, result);
      }
      return result;
    })
    .finally(() => {
      if (inFlightCache.get(key) === promise) {
        inFlightCache.delete(key);
      }
    });
  inFlightCache.set(key, promise);
  return promise;
}

function getAiClient(): AiClientLike {
  if (customAiClientFactory) {
    return customAiClientFactory();
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface CoachPrefsPayload {
  shootingMode?: string;
  skillLevel?: string;
  style?: string;
  language?: string;
}

function sanitizeShortString(value: unknown, fallback: string, maxLen = 40): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/[\r\n]+/g, ' ').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

export function sanitizePreferences(raw: unknown): CoachPrefsPayload {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  return {
    shootingMode: sanitizeShortString(obj.shootingMode, 'Portrait', 40),
    skillLevel: sanitizeShortString(obj.skillLevel, 'Beginner', 30),
    style: sanitizeShortString(obj.style, 'Natural', 30),
    language: sanitizeShortString(obj.language, 'English', 30),
  };
}

export function buildSystemInstruction(prefs: CoachPrefsPayload): string {
  const mode = prefs.shootingMode || 'Portrait';
  const skill = prefs.skillLevel || 'Beginner';
  const style = prefs.style || 'Natural';
  const language = prefs.language || 'English';

  const skillGuide =
    skill === 'Beginner'
      ? 'Use plain everyday words with zero jargon.'
      : skill === 'Hobbyist'
        ? 'Use practical photography terms with brief context.'
        : 'Use concise enthusiast terms like exposure compensation, focal compression, and key-to-fill ratio.';

  const langGuide =
    language === 'Hindi'
      ? 'Write all user-facing strings in natural Hindi (Devanagari). Keep JSON keys in English.'
      : language === 'Marathi'
        ? 'Write all user-facing strings in natural Marathi (Devanagari). Keep JSON keys in English.'
        : 'Write all user-facing strings in concise, active-voice English.';

  return [
    `You are AAKSHA, an expert photography coach tailoring feedback for ${mode} (${skill}, ${style}, ${language}).`,
    skillGuide,
    langGuide,
    'Give concrete physical actions (where to step, camera height, turn toward light). Keep every string crisp and brief.',
    'Scores (1-10) rate photographic technique only, never the person. Never comment on attractiveness, face, body, skin, weight, age, ethnicity, or clothing, and never identify people. Redirect any appearance question to light, framing, and pose.',
    'If the image is too dark or blurry to judge, set confidence to "low" and state what is needed.',
  ].join(' ');
}

const fullAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    scene: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING },
        summary: { type: Type.STRING },
      },
      required: ['type', 'summary'],
    },
    topFix: { type: Type.STRING },
    lighting: {
      type: Type.OBJECT,
      properties: {
        condition: { type: Type.STRING },
        direction: { type: Type.STRING },
        quality: { type: Type.STRING },
        score: { type: Type.INTEGER },
        explanation: { type: Type.STRING },
        fixes: { type: Type.ARRAY, items: { type: Type.STRING } },
        lightArrow: {
          type: Type.OBJECT,
          properties: {
            fromX: { type: Type.NUMBER },
            fromY: { type: Type.NUMBER },
            toX: { type: Type.NUMBER },
            toY: { type: Type.NUMBER },
          },
          required: ['fromX', 'fromY', 'toX', 'toY'],
        },
      },
      required: ['condition', 'direction', 'quality', 'score', 'explanation', 'fixes', 'lightArrow'],
    },
    composition: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.INTEGER },
        subjectBox: {
          type: Type.OBJECT,
          properties: {
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
            w: { type: Type.NUMBER },
            h: { type: Type.NUMBER },
          },
          required: ['x', 'y', 'w', 'h'],
        },
        suggestedSubjectPoint: {
          type: Type.OBJECT,
          properties: {
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
          },
          required: ['x', 'y'],
        },
        horizonTiltDeg: { type: Type.NUMBER },
        suggestedCrop: {
          type: Type.OBJECT,
          properties: {
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
            w: { type: Type.NUMBER },
            h: { type: Type.NUMBER },
          },
          required: ['x', 'y', 'w', 'h'],
        },
        issues: { type: Type.ARRAY, items: { type: Type.STRING } },
        fixes: { type: Type.ARRAY, items: { type: Type.STRING } },
        shortNote: { type: Type.STRING },
      },
      required: [
        'score',
        'subjectBox',
        'suggestedSubjectPoint',
        'horizonTiltDeg',
        'suggestedCrop',
        'issues',
        'fixes',
        'shortNote',
      ],
    },
    camera: {
      type: Type.OBJECT,
      properties: {
        score: { type: Type.INTEGER },
        currentAngle: { type: Type.STRING },
        suggestedAngle: { type: Type.STRING },
        moveInstruction: { type: Type.STRING },
        distanceAdvice: { type: Type.STRING },
      },
      required: ['score', 'currentAngle', 'suggestedAngle', 'moveInstruction', 'distanceAdvice'],
    },
    pose: {
      type: Type.OBJECT,
      properties: {
        applicable: { type: Type.BOOLEAN },
        score: { type: Type.INTEGER },
        suggestions: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              steps: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['name', 'steps'],
          },
        },
      },
      required: ['applicable', 'score', 'suggestions'],
    },
    confidence: { type: Type.STRING },
    unclearReason: { type: Type.STRING },
  },
  required: ['scene', 'topFix', 'lighting', 'composition', 'camera', 'pose', 'confidence'],
};

function clamp01(val: unknown, fallback = 0.5): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0.02, Math.min(0.98, n));
}

function clampScore(val: unknown, fallback = 6): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(1, Math.min(10, n));
}

export function validateAndNormalizeAnalysis(raw: unknown) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Model returned non-object analysis payload.');
  }
  const d = raw as Record<string, any>;

  const lightingRaw = d.lighting && typeof d.lighting === 'object' ? d.lighting : {};
  const compRaw = d.composition && typeof d.composition === 'object' ? d.composition : {};
  const cameraRaw = d.camera && typeof d.camera === 'object' ? d.camera : {};
  const poseRaw = d.pose && typeof d.pose === 'object' ? d.pose : {};
  const sceneRaw = d.scene && typeof d.scene === 'object' ? d.scene : {};

  const subBox = compRaw.subjectBox || { x: 0.3, y: 0.25, w: 0.4, h: 0.5 };
  const cropBox = compRaw.suggestedCrop || { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
  const sugPt = compRaw.suggestedSubjectPoint || { x: 0.34, y: 0.45 };
  const arrow = lightingRaw.lightArrow || { fromX: 0.15, fromY: 0.15, toX: 0.5, toY: 0.5 };

  const normalizeBox = (b: any) => {
    const x = clamp01(b?.x, 0.25);
    const y = clamp01(b?.y, 0.2);
    const rawW = typeof b?.w === 'number' && Number.isFinite(b.w) ? b.w : 0.45;
    const rawH = typeof b?.h === 'number' && Number.isFinite(b.h) ? b.h : 0.5;
    const w = Math.max(0.08, Math.min(1 - x, rawW));
    const h = Math.max(0.08, Math.min(1 - y, rawH));
    return { x, y, w, h };
  };

  const confidenceVal = ['low', 'medium', 'high'].includes(d.confidence) ? d.confidence : 'medium';
  const poseApplicable = Boolean(poseRaw.applicable);

  return {
    scene: {
      type: String(sceneRaw.type || 'Scene'),
      summary: String(sceneRaw.summary || 'Photo reviewed for lighting, framing, and camera position.'),
    },
    topFix: String(
      d.topFix ||
        lightingRaw.fixes?.[0] ||
        compRaw.fixes?.[0] ||
        'Turn toward softer side light and level your frame.'
    ),
    lighting: {
      condition: String(lightingRaw.condition || 'Ambient light'),
      direction: String(lightingRaw.direction || 'Side'),
      quality: String(lightingRaw.quality || 'Moderate'),
      score: clampScore(lightingRaw.score, 6),
      explanation: String(lightingRaw.explanation || 'Check how the brightest light source falls across your subject.'),
      fixes: Array.isArray(lightingRaw.fixes) ? lightingRaw.fixes.slice(0, 3).map(String) : [],
      lightArrow: {
        fromX: clamp01(arrow.fromX, 0.15),
        fromY: clamp01(arrow.fromY, 0.15),
        toX: clamp01(arrow.toX, 0.5),
        toY: clamp01(arrow.toY, 0.48),
      },
    },
    composition: {
      score: clampScore(compRaw.score, 6),
      subjectBox: normalizeBox(subBox),
      suggestedSubjectPoint: {
        x: clamp01(sugPt.x, 0.35),
        y: clamp01(sugPt.y, 0.45),
      },
      horizonTiltDeg:
        typeof compRaw.horizonTiltDeg === 'number' && Number.isFinite(compRaw.horizonTiltDeg)
          ? Math.max(-25, Math.min(25, Number(compRaw.horizonTiltDeg.toFixed(1))))
          : 0,
      suggestedCrop: normalizeBox(cropBox),
      issues: Array.isArray(compRaw.issues) ? compRaw.issues.slice(0, 3).map(String) : [],
      fixes: Array.isArray(compRaw.fixes) ? compRaw.fixes.slice(0, 3).map(String) : [],
      shortNote: compRaw.shortNote ? String(compRaw.shortNote) : undefined,
    },
    camera: {
      score: clampScore(cameraRaw.score, 6),
      currentAngle: String(cameraRaw.currentAngle || 'Eye level'),
      suggestedAngle: String(cameraRaw.suggestedAngle || 'Adjusted eye level'),
      moveInstruction: String(cameraRaw.moveInstruction || 'Take one small step to simplify the background.'),
      distanceAdvice: String(cameraRaw.distanceAdvice || 'Keep comfortable framing margin around the subject.'),
    },
    pose: {
      applicable: poseApplicable,
      score: poseApplicable ? clampScore(poseRaw.score, 6) : 0,
      suggestions:
        poseApplicable && Array.isArray(poseRaw.suggestions)
          ? poseRaw.suggestions.slice(0, 3).map((p: any) => ({
              name: String(p?.name || 'Natural stance'),
              steps: Array.isArray(p?.steps) ? p.steps.slice(0, 3).map(String) : [],
            }))
          : [],
    },
    confidence: confidenceVal,
    unclearReason: d.unclearReason ? String(d.unclearReason) : undefined,
  };
}

class ClientValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function extractBase64(dataUrlOrBase64: string): { mimeType: string; data: string } {
  if (typeof dataUrlOrBase64 !== 'string' || !dataUrlOrBase64.trim()) {
    throw new ClientValidationError('Invalid image payload.', 400);
  }
  if (dataUrlOrBase64.length > MAX_IMAGE_CHARS) {
    throw new ClientValidationError('Image is too large. Please upload a smaller photo.', 413);
  }

  const trimmed = dataUrlOrBase64.trim();
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(trimmed);
  if (match) {
    const rawMime = match[1].toLowerCase();
    if (!ALLOWED_IMAGE_MIME_TYPES.has(rawMime)) {
      throw new ClientValidationError('Unsupported image format. Please use JPEG, PNG, or WebP.', 400);
    }
    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    return { mimeType: normalizedMime, data: match[2].replace(/\s+/g, '') };
  }

  if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
    return { mimeType: 'image/jpeg', data: trimmed.replace(/\s+/g, '') };
  }

  throw new ClientValidationError('Malformed image data. Please upload a valid photo.', 400);
}

export function parseJsonResponse(text: string | undefined): any {
  if (!text) {
    throw new Error('Empty response from Gemini.');
  }
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error('Could not parse JSON from Gemini response.');
  }
}

export function mapApiError(err: any): { status: number; message: string } {
  if (err instanceof ClientValidationError) {
    return { status: err.status, message: err.message };
  }
  const msg = String(err?.message || err || 'Unknown error');
  if (msg.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'Gemini API key is missing on the server. Set GEMINI_API_KEY in your environment variables.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'Gemini is experiencing a brief traffic spike right now. Wait a moment and tap Retry.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Coaching requests are temporarily rate-limited. Wait a few seconds and retry.' };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'API key was rejected by Gemini. Verify your GEMINI_API_KEY setting.' };
  }
  return { status: 502, message: 'Could not reach Gemini cleanly. Tap Retry to try again.' };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRateLimitError(err: any): boolean {
  const msg = String(err?.message || err || '');
  const status = err?.status;
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('rate limit')
  );
}

function parseRetryDelayMs(err: any): number {
  const msg = String(err?.message || err || '');
  const secMatch = /retry(?:Delay| in| after)[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*s/i.exec(msg);
  if (secMatch) {
    const ms = Math.round(parseFloat(secMatch[1]) * 1000);
    return Math.max(12000, Math.min(60000, ms));
  }
  return 28000;
}

function isTransientServerError(err: any): boolean {
  const msg = String(err?.message || err || '');
  const status = err?.status;
  return (
    status === 503 ||
    status === 500 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('Empty text')
  );
}

async function paceOutboundCall(minGapMs: number) {
  const now = Date.now();
  const wait = lastOutboundCallAt + minGapMs - now;
  lastOutboundCallAt = Math.max(now, lastOutboundCallAt + minGapMs);
  if (wait > 0) {
    await sleep(wait);
  }
}

interface ModelTarget {
  model: string;
  level: ThinkingLevel;
}

async function callWithFastFailover(
  contents: any,
  configBase: Record<string, any>,
  options: { priority?: 'high' | 'live'; preferLite?: boolean } = {}
) {
  const ai = getAiClient();
  const isLive = options.priority === 'live';

  const targets: ModelTarget[] = [
    { model: FAST_FLASH_MODEL, level: ThinkingLevel.MINIMAL },
    { model: PRIMARY_ANALYSIS_MODEL, level: ThinkingLevel.LOW },
  ];

  const now = Date.now();
  const startOffset = options.preferLite ? 0 : modelRoundRobinCounter++ % targets.length;
  const rotated = [...targets.slice(startOffset), ...targets.slice(0, startOffset)];
  const ordered = rotated.sort((a, b) => {
    const coolA = modelCooldownUntil.get(a.model) ?? 0;
    const coolB = modelCooldownUntil.get(b.model) ?? 0;
    const readyA = coolA <= now ? 0 : 1;
    const readyB = coolB <= now ? 0 : 1;
    if (readyA !== readyB) return readyA - readyB;
    return coolA - coolB;
  });

  if (!isLive) activePriorityRequests++;

  let lastErr: any = null;
  const maxPasses = isLive ? 1 : 2;

  try {
    for (let pass = 0; pass < maxPasses; pass++) {
      if (pass > 0) {
        await sleep(1600 + Math.round(Math.random() * 700));
      }

      for (const target of ordered) {
        const cooldownEnd = modelCooldownUntil.get(target.model) ?? 0;
        if (
          pass === 0 &&
          cooldownEnd > Date.now() &&
          ordered.some((t) => (modelCooldownUntil.get(t.model) ?? 0) <= Date.now())
        ) {
          continue;
        }

        const attemptsForTarget = isLive ? 1 : 2;
        for (let attempt = 0; attempt < attemptsForTarget; attempt++) {
          try {
            await paceOutboundCall(isLive ? 900 : 350);

            const timeoutPromise = new Promise<never>((_resolve, reject) => {
              setTimeout(
                () => reject(new Error('503 UNAVAILABLE: Request timed out during high demand.')),
                isLive ? 9000 : 15000
              );
            });

            const response = await Promise.race([
              ai.models.generateContent({
                model: target.model,
                contents,
                config: {
                  ...configBase,
                  thinkingConfig: { thinkingLevel: target.level },
                },
              }),
              timeoutPromise,
            ]);

            if (!response.text) {
              throw new Error(`Empty text from ${target.model}`);
            }
            modelCooldownUntil.delete(target.model);
            return response;
          } catch (err: any) {
            lastErr = err;

            if (isRateLimitError(err)) {
              modelCooldownUntil.set(target.model, Date.now() + parseRetryDelayMs(err));
              break;
            }

            if (isTransientServerError(err)) {
              if (attempt < attemptsForTarget - 1) {
                await sleep(450 * Math.pow(2, attempt));
                continue;
              }
              break;
            }

            throw err;
          }
        }
      }

      if (!isRateLimitError(lastErr) && !isTransientServerError(lastErr)) {
        break;
      }
    }

    throw lastErr || new Error('Gemini analysis failed after retries.');
  } finally {
    if (!isLive) activePriorityRequests = Math.max(0, activePriorityRequests - 1);
  }
}

export async function handleCoachApiRequest(
  method: string,
  rawPathname: string,
  rawBody: unknown,
  clientKey = 'local'
): Promise<ApiHandlerResult> {
  const normalizedMethod = method.toUpperCase();
  const pathname = rawPathname
    .replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '/api')
    .replace(/\/+$/, '') || '/';
  const body = rawBody && typeof rawBody === 'object' ? (rawBody as Record<string, any>) : {};

  if (pathname === '/api/health') {
    if (normalizedMethod !== 'GET') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    return {
      status: 200,
      body: { ok: true, fastModel: FAST_FLASH_MODEL, primaryModel: PRIMARY_ANALYSIS_MODEL },
    };
  }

  if (pathname === '/api/coach/clear') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    cacheEpoch += 1;
    analysisCache.clear();
    inFlightCache.clear();
    return { status: 200, body: { ok: true } };
  }

  const rateCheck = checkClientRateLimit(clientKey);
  if (!rateCheck.allowed) {
    return {
      status: 429,
      headers: { 'Retry-After': String(rateCheck.retryAfterSec) },
      body: {
        error: 'Too many coaching requests in a short window. Wait a few seconds and retry.',
      },
    };
  }

  if (pathname === '/api/coach/analyze') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { image, preferences } = body;
    if (!image || typeof image !== 'string') {
      return { status: 400, body: { error: 'Missing image data for analysis.' } };
    }

    const cleanPrefs = sanitizePreferences(preferences);
    const cacheKey = makeCacheKey('analyze', image, cleanPrefs);

    try {
      const validated = await runDeduplicated(cacheKey, async () => {
        const { mimeType, data } = extractBase64(image);
        const systemInstruction = buildSystemInstruction(cleanPrefs);

        const promptText =
          'Analyze this photo like a photo editor marking a contact sheet. ' +
          'Give normalized 0-1 subjectBox, suggestedSubjectPoint, suggestedCrop, lightArrow, accurate horizonTiltDeg, a 3-5 word shortNote, concise fixes (max 2-3 per section), and 2 pose ideas (3 short steps each) only if people are present.';

        const response = await callWithFastFailover(
          {
            parts: [
              { inlineData: { mimeType, data } },
              { text: promptText },
            ],
          },
          {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: fullAnalysisSchema,
          },
          { priority: 'high' }
        );

        const parsed = parseJsonResponse(response.text);
        return validateAndNormalizeAnalysis(parsed);
      });

      return { status: 200, body: validated };
    } catch (err) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/live-tip') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { image, preferences, previousTip } = body;
    if (!image || typeof image !== 'string') {
      return { status: 400, body: { error: 'Missing viewfinder frame.' } };
    }

    const safePreviousTip =
      typeof previousTip === 'string' ? previousTip.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_TIP_CHARS) : '';

    const now = Date.now();
    if (activePriorityRequests > 0 || now - lastLiveTipAt < 5500) {
      return {
        status: 200,
        body: {
          tip: safePreviousTip || 'Hold steady and frame your subject on a third.',
          focusArea: 'steady',
          skipped: true,
        },
      };
    }
    lastLiveTipAt = now;

    try {
      const { mimeType, data } = extractBase64(image);
      const systemInstruction = buildSystemInstruction(sanitizePreferences(preferences));

      const response = await callWithFastFailover(
        {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text:
                'Give ONE physical camera adjustment for this live viewfinder in MAX 12 words. ' +
                (safePreviousTip ? `Avoid repeating: "${safePreviousTip}". ` : '') +
                'Include normalized 0-1 point.',
            },
          ],
        },
        {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tip: { type: Type.STRING },
              focusArea: { type: Type.STRING },
              point: {
                type: Type.OBJECT,
                properties: {
                  x: { type: Type.NUMBER },
                  y: { type: Type.NUMBER },
                },
                required: ['x', 'y'],
              },
            },
            required: ['tip', 'focusArea'],
          },
        },
        { priority: 'live', preferLite: true }
      );

      const parsed = parseJsonResponse(response.text);
      const validAreas = ['light', 'framing', 'camera', 'pose', 'steady'];
      return {
        status: 200,
        body: {
          tip: String(parsed?.tip || 'Hold steady and check your light direction.').trim(),
          focusArea: validAreas.includes(parsed?.focusArea) ? parsed.focusArea : 'framing',
          point: parsed?.point
            ? { x: clamp01(parsed.point.x, 0.5), y: clamp01(parsed.point.y, 0.5) }
            : undefined,
        },
      };
    } catch (err) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/followup') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { image, question, analysis, history, preferences } = body;
    if (!image || typeof image !== 'string' || !question || typeof question !== 'string' || !question.trim()) {
      return { status: 400, body: { error: 'Provide both the photo and a question.' } };
    }

    const safeQuestion = question.trim().slice(0, MAX_QUESTION_CHARS);

    try {
      const { mimeType, data } = extractBase64(image);
      const systemInstruction =
        buildSystemInstruction(sanitizePreferences(preferences)) +
        ' Answer concisely in 2 to 3 plain sentences with specific physical actions tied to this photo.';

      const historyText = Array.isArray(history)
        ? history
            .slice(-4)
            .map((m: any) => {
              const role = m?.role === 'user' ? 'Photographer' : 'Coach';
              const text = typeof m?.text === 'string' ? m.text.trim().slice(0, 600) : '';
              return text ? `${role}: ${text}` : '';
            })
            .filter(Boolean)
            .join('\n')
        : '';

      const summary = typeof analysis?.scene?.summary === 'string' ? analysis.scene.summary.slice(0, 300) : '';
      const topFix = typeof analysis?.topFix === 'string' ? analysis.topFix.slice(0, 300) : '';
      const contextNote = summary || topFix ? `Summary: ${summary}. Top fix: ${topFix}.` : '';

      const response = await callWithFastFailover(
        {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text: `${contextNote}\n${historyText ? `${historyText}\n` : ''}Question: ${safeQuestion}`,
            },
          ],
        },
        { systemInstruction }
      );

      return {
        status: 200,
        body: { answer: (response.text || 'Try shifting slightly toward softer side light and reframing.').trim() },
      };
    } catch (err) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/compare') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { beforeImage, afterImage, preferences } = body;
    if (!beforeImage || typeof beforeImage !== 'string' || !afterImage || typeof afterImage !== 'string') {
      return { status: 400, body: { error: 'Both original and retake photos are required to compare.' } };
    }

    const cleanPrefs = sanitizePreferences(preferences);
    const cacheKey = makeCacheKey('compare', beforeImage, afterImage, cleanPrefs);

    try {
      const result = await runDeduplicated(cacheKey, async () => {
        const before = extractBase64(beforeImage);
        const after = extractBase64(afterImage);
        const systemInstruction = buildSystemInstruction(cleanPrefs);

        const response = await callWithFastFailover(
          {
            parts: [
              { text: 'Photo 1 (Original):' },
              { inlineData: { mimeType: before.mimeType, data: before.data } },
              { text: 'Photo 2 (Retake):' },
              { inlineData: { mimeType: after.mimeType, data: after.data } },
              {
                text:
                  'Compare Photo 1 (Original) vs Photo 2 (Retake) on technique only (light, framing, horizon, angle, pose). ' +
                  'List 2-3 improvements, give 1-10 technique scores for each, and one next thing to try.',
              },
            ],
          },
          {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
                nextTry: { type: Type.STRING },
                beforeScore: { type: Type.INTEGER },
                afterScore: { type: Type.INTEGER },
              },
              required: ['summary', 'improvements', 'nextTry', 'beforeScore', 'afterScore'],
            },
          },
          { priority: 'high' }
        );

        const parsed = parseJsonResponse(response.text);
        return {
          summary: String(parsed?.summary || 'Clear progress between the two frames.'),
          improvements: Array.isArray(parsed?.improvements) ? parsed.improvements.map(String) : [],
          nextTry: String(parsed?.nextTry || 'Take one more frame checking the background edges.'),
          beforeScore: clampScore(parsed?.beforeScore, 5),
          afterScore: clampScore(parsed?.afterScore, 7),
        };
      });

      return { status: 200, body: result };
    } catch (err) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/practice') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { issues, preferences } = body;
    const cleanPrefs = sanitizePreferences(preferences);
    const cleanIssues = Array.isArray(issues)
      ? issues
          .slice(0, 8)
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.replace(/[\r\n]+/g, ' ').trim().slice(0, 200))
      : [];
    const cacheKey = makeCacheKey('practice', cleanIssues, cleanPrefs);

    try {
      const result = await runDeduplicated(cacheKey, async () => {
        const systemInstruction = buildSystemInstruction(cleanPrefs);
        const issueList =
          cleanIssues.length > 0
            ? `Session issues:\n- ${cleanIssues.join('\n- ')}`
            : `Create 3 foundational ${cleanPrefs.shootingMode || 'Portrait'} drills for ${cleanPrefs.skillLevel || 'Beginner'} level.`;

        const response = await callWithFastFailover(
          `${issueList}\nReturn exactly 3 concise hands-on phone photography practice challenges.`,
          {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                challenges: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      id: { type: Type.STRING },
                      title: { type: Type.STRING },
                      targetSkill: { type: Type.STRING },
                      brief: { type: Type.STRING },
                      steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                      targetCount: { type: Type.INTEGER },
                    },
                    required: ['id', 'title', 'targetSkill', 'brief', 'steps', 'targetCount'],
                  },
                },
              },
              required: ['challenges'],
            },
          },
          { priority: 'high' }
        );

        const parsed = parseJsonResponse(response.text);
        const list = Array.isArray(parsed?.challenges) ? parsed.challenges.slice(0, 3) : [];
        if (list.length === 0) {
          throw new Error('Model returned empty challenge list.');
        }

        return {
          challenges: list.map((c: any, idx: number) => ({
            id: String(c.id || `drill-${idx + 1}`),
            title: String(c.title || 'Practice frame study'),
            targetSkill: String(c.targetSkill || 'Composition'),
            brief: String(c.brief || ''),
            steps: Array.isArray(c.steps) ? c.steps.slice(0, 3).map(String) : [],
            targetCount: Math.max(2, Math.min(5, Number(c.targetCount) || 3)),
            completedCount: 0,
          })),
        };
      });

      return { status: 200, body: result };
    } catch (err) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  return { status: 404, body: { error: 'API route not found.' } };
}
