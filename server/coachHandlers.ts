import crypto from 'crypto';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  buildSystemInstruction,
  compareSchema,
  fullAnalysisSchema,
  liveTipSchema,
  practiceSchema,
  sanitizePreferences,
} from './coachPrompts.ts';
import {
  clamp01,
  clampScore,
  extractBase64,
  isRateLimitError,
  isRecord,
  isTransientServerError,
  mapApiError,
  parseJsonResponse,
  parseRetryDelayMs,
  validateAndNormalizeAnalysis,
} from './coachNormalizers.ts';

export {
  buildSystemInstruction,
  extractBase64,
  mapApiError,
  parseJsonResponse,
  sanitizePreferences,
  validateAndNormalizeAnalysis,
};

// Fast multimodal models: gemini-4-hydrogen (LOW thinking) + gemini-3.1-flash-lite (MINIMAL zero-thinking)
export const PRIMARY_ANALYSIS_MODEL = process.env.GEMINI_PRIMARY_MODEL || 'gemini-4-hydrogen';
export const FAST_FLASH_MODEL = process.env.GEMINI_FAST_MODEL || 'gemini-3.1-flash-lite';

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
  value: unknown;
  expiresAt: number;
}
const analysisCache = new Map<string, CacheEntry>();
const inFlightCache = new Map<string, Promise<unknown>>();
let cacheEpoch = 0;

// Per-model rate-limit cooldown timestamps (ms) so a 429'd model is skipped until cooled down
const modelCooldownUntil = new Map<string, number>();
let modelRoundRobinCounter = 0;
let activePriorityRequests = 0;
let lastOutboundCallAt = 0;
let lastLiveTipAt = 0;

type GeminiPart =
  | { text: string }
  | { inlineData: { mimeType: string; data: string } };

type GeminiContents = string | { parts: GeminiPart[] };

interface GenerateContentParams {
  model: string;
  contents: GeminiContents;
  config?: Record<string, unknown>;
}

export interface AiClientLike {
  models: {
    generateContent: (params: GenerateContentParams) => Promise<{ text?: string }>;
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

function cacheGet(key: string): unknown {
  const entry = analysisCache.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    analysisCache.delete(key);
    return undefined;
  }
  return entry.value;
}

function cacheSet(key: string, value: unknown): void {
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
  const client = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return {
    models: {
      generateContent: (params) =>
        client.models.generateContent(params as Parameters<typeof client.models.generateContent>[0]),
    },
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function paceOutboundCall(minGapMs: number): Promise<void> {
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
  contents: GeminiContents,
  configBase: Record<string, unknown>,
  options: { priority?: 'high' | 'live'; preferLite?: boolean } = {}
): Promise<{ text?: string }> {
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

  let lastErr: unknown = null;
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
          } catch (err: unknown) {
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

    throw lastErr instanceof Error ? lastErr : new Error('Gemini analysis failed after retries.');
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
  const pathname =
    rawPathname.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '/api').replace(/\/+$/, '') || '/';
  const body: Record<string, unknown> = isRecord(rawBody) ? rawBody : {};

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
            parts: [{ inlineData: { mimeType, data } }, { text: promptText }],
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
    } catch (err: unknown) {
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
      typeof previousTip === 'string'
        ? previousTip.replace(/[\r\n]+/g, ' ').trim().slice(0, MAX_TIP_CHARS)
        : '';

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
          responseSchema: liveTipSchema,
        },
        { priority: 'live', preferLite: true }
      );

      const parsedRaw = parseJsonResponse(response.text);
      const parsed = isRecord(parsedRaw) ? parsedRaw : {};
      const validAreas = ['light', 'framing', 'camera', 'pose', 'steady'];
      const focusArea =
        typeof parsed.focusArea === 'string' && validAreas.includes(parsed.focusArea)
          ? parsed.focusArea
          : 'framing';
      const pointObj = isRecord(parsed.point) ? parsed.point : null;

      return {
        status: 200,
        body: {
          tip: String(parsed.tip || 'Hold steady and check your light direction.').trim(),
          focusArea,
          point: pointObj ? { x: clamp01(pointObj.x, 0.5), y: clamp01(pointObj.y, 0.5) } : undefined,
        },
      };
    } catch (err: unknown) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/followup') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { image, question, analysis, history, preferences } = body;
    if (
      !image ||
      typeof image !== 'string' ||
      !question ||
      typeof question !== 'string' ||
      !question.trim()
    ) {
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
            .map((entry: unknown) => {
              const m = isRecord(entry) ? entry : {};
              const role = m.role === 'user' ? 'Photographer' : 'Coach';
              const text = typeof m.text === 'string' ? m.text.trim().slice(0, 600) : '';
              return text ? `${role}: ${text}` : '';
            })
            .filter(Boolean)
            .join('\n')
        : '';

      const analysisObj = isRecord(analysis) ? analysis : {};
      const sceneObj = isRecord(analysisObj.scene) ? analysisObj.scene : {};
      const summary = typeof sceneObj.summary === 'string' ? sceneObj.summary.slice(0, 300) : '';
      const topFix = typeof analysisObj.topFix === 'string' ? analysisObj.topFix.slice(0, 300) : '';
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
        body: {
          answer: (
            response.text || 'Try shifting slightly toward softer side light and reframing.'
          ).trim(),
        },
      };
    } catch (err: unknown) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  if (pathname === '/api/coach/compare') {
    if (normalizedMethod !== 'POST') {
      return { status: 405, body: { error: 'Method not allowed.' } };
    }
    const { beforeImage, afterImage, preferences } = body;
    if (
      !beforeImage ||
      typeof beforeImage !== 'string' ||
      !afterImage ||
      typeof afterImage !== 'string'
    ) {
      return {
        status: 400,
        body: { error: 'Both original and retake photos are required to compare.' },
      };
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
            responseSchema: compareSchema,
          },
          { priority: 'high' }
        );

        const parsedRaw = parseJsonResponse(response.text);
        const parsed = isRecord(parsedRaw) ? parsedRaw : {};
        return {
          summary: String(parsed.summary || 'Clear progress between the two frames.'),
          improvements: Array.isArray(parsed.improvements) ? parsed.improvements.map(String) : [],
          nextTry: String(parsed.nextTry || 'Take one more frame checking the background edges.'),
          beforeScore: clampScore(parsed.beforeScore, 5),
          afterScore: clampScore(parsed.afterScore, 7),
        };
      });

      return { status: 200, body: result };
    } catch (err: unknown) {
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
            responseSchema: practiceSchema,
          },
          { priority: 'high' }
        );

        const parsedRaw = parseJsonResponse(response.text);
        const parsed = isRecord(parsedRaw) ? parsedRaw : {};
        const list = Array.isArray(parsed.challenges) ? parsed.challenges.slice(0, 3) : [];
        if (list.length === 0) {
          throw new Error('Model returned empty challenge list.');
        }

        return {
          challenges: list.map((entry: unknown, idx: number) => {
            const c = isRecord(entry) ? entry : {};
            return {
              id: String(c.id || `drill-${idx + 1}`),
              title: String(c.title || 'Practice frame study'),
              targetSkill: String(c.targetSkill || 'Composition'),
              brief: String(c.brief || ''),
              steps: Array.isArray(c.steps) ? c.steps.slice(0, 3).map(String) : [],
              targetCount: Math.max(2, Math.min(5, Number(c.targetCount) || 3)),
              completedCount: 0,
            };
          }),
        };
      });

      return { status: 200, body: result };
    } catch (err: unknown) {
      const mapped = mapApiError(err);
      return { status: mapped.status, body: { error: mapped.message } };
    }
  }

  return { status: 404, body: { error: 'API route not found.' } };
}
