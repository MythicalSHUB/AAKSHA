import 'dotenv/config';
import crypto from 'crypto';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Fast multimodal models: gemini-4-hydrogen (LOW thinking) + gemini-3.1-flash-lite (MINIMAL zero-thinking)
const PRIMARY_ANALYSIS_MODEL = 'gemini-4-hydrogen';
const FAST_FLASH_MODEL = 'gemini-3.1-flash-lite';

// Ephemeral in-memory response cache (max 20 entries, never written to disk, cleared on Clear session)
const analysisCache = new Map<string, any>();

function cacheSet(key: string, value: any) {
  if (analysisCache.size >= 20) {
    const firstKey = analysisCache.keys().next().value;
    if (firstKey) analysisCache.delete(firstKey);
  }
  analysisCache.set(key, value);
}

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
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

function buildSystemInstruction(prefs: CoachPrefsPayload): string {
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

function validateAndNormalizeAnalysis(raw: unknown) {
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
    topFix: String(d.topFix || lightingRaw.fixes?.[0] || compRaw.fixes?.[0] || 'Turn toward softer side light and level your frame.'),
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

function extractBase64(dataUrlOrBase64: string): { mimeType: string; data: string } {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrlOrBase64);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: 'image/jpeg', data: dataUrlOrBase64 };
}

function parseJsonResponse(text: string | undefined): any {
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

function mapApiError(err: any): { status: number; message: string } {
  const msg = String(err?.message || err || 'Unknown error');
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 500, message: 'Gemini API key is missing on the server. Check Settings > Secrets.' };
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
    return { status: 403, message: 'API key was rejected by Gemini. Verify your key in Settings > Secrets.' };
  }
  return { status: 502, message: 'Could not reach Gemini cleanly. Tap Retry to try again.' };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(err: any): boolean {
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

/**
 * Calls gemini-3.1-flash-lite (zero-thinking MINIMAL for ~1.5s latency) with fast
 * exponential backoff retries on transient 503 bursts, falling back to gemini-4-hydrogen
 * if the lite endpoint stays busy.
 */
async function callWithFastFailover(
  contents: any,
  configBase: Record<string, any>
) {
  const ai = getAiClient();
  const plan: { model: string; level: ThinkingLevel; retries: number }[] = [
    { model: FAST_FLASH_MODEL, level: ThinkingLevel.MINIMAL, retries: 3 },
    { model: PRIMARY_ANALYSIS_MODEL, level: ThinkingLevel.LOW, retries: 1 },
  ];

  let lastErr: any = null;

  for (const target of plan) {
    for (let attempt = 0; attempt < target.retries; attempt++) {
      try {
        const timeoutPromise = new Promise<never>((_resolve, reject) => {
          setTimeout(
            () => reject(new Error('503 UNAVAILABLE: Request timed out during high demand.')),
            14000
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
        return response;
      } catch (err: any) {
        lastErr = err;
        // Stop retrying this target immediately on hard auth/quota errors
        if (!isRetryableError(err)) {
          break;
        }
        if (attempt < target.retries - 1) {
          await sleep(450 * Math.pow(2, attempt));
        }
      }
    }
  }

  throw lastErr || new Error('Gemini analysis failed after retries.');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, fastModel: FAST_FLASH_MODEL, primaryModel: PRIMARY_ANALYSIS_MODEL });
  });

  app.post('/api/coach/clear', (_req: Request, res: Response) => {
    analysisCache.clear();
    res.json({ ok: true });
  });

  // 1. Full structured photo analysis (fast zero-thinking Flash Lite primary + Flash 4 LOW failover + ephemeral cache)
  app.post('/api/coach/analyze', async (req: Request, res: Response) => {
    const { image, preferences } = req.body || {};
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Missing image data for analysis.' });
      return;
    }

    const cacheKey = crypto
      .createHash('sha1')
      .update(image.slice(0, 6000) + '|' + image.length + '|' + JSON.stringify(preferences || {}))
      .digest('hex');

    if (analysisCache.has(cacheKey)) {
      res.json(analysisCache.get(cacheKey));
      return;
    }

    const { mimeType, data } = extractBase64(image);
    const systemInstruction = buildSystemInstruction(preferences || {});

    const promptText =
      'Analyze this photo like a photo editor marking a contact sheet. ' +
      'Give normalized 0-1 subjectBox, suggestedSubjectPoint, suggestedCrop, lightArrow, accurate horizonTiltDeg, a 3-5 word shortNote, concise fixes (max 2-3 per section), and 2 pose ideas (3 short steps each) only if people are present.';

    try {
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
        }
      );

      const parsed = parseJsonResponse(response.text);
      const validated = validateAndNormalizeAnalysis(parsed);
      cacheSet(cacheKey, validated);
      res.json(validated);
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 2. Live coach 4-second viewfinder tip (ultra-fast MINIMAL thinking)
  app.post('/api/coach/live-tip', async (req: Request, res: Response) => {
    const { image, preferences, previousTip } = req.body || {};
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Missing viewfinder frame.' });
      return;
    }

    try {
      const { mimeType, data } = extractBase64(image);
      const systemInstruction = buildSystemInstruction(preferences || {});

      const response = await callWithFastFailover(
        {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text:
                'Give ONE physical camera adjustment for this live viewfinder in MAX 12 words. ' +
                (previousTip ? `Avoid repeating: "${previousTip}". ` : '') +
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
        }
      );

      const parsed = parseJsonResponse(response.text);
      const validAreas = ['light', 'framing', 'camera', 'pose', 'steady'];
      res.json({
        tip: String(parsed?.tip || 'Hold steady and check your light direction.').trim(),
        focusArea: validAreas.includes(parsed?.focusArea) ? parsed.focusArea : 'framing',
        point: parsed?.point
          ? { x: clamp01(parsed.point.x, 0.5), y: clamp01(parsed.point.y, 0.5) }
          : undefined,
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 3. Follow-up Q&A grounded in the photo + analysis
  app.post('/api/coach/followup', async (req: Request, res: Response) => {
    const { image, question, analysis, history, preferences } = req.body || {};
    if (!image || !question || typeof question !== 'string') {
      res.status(400).json({ error: 'Provide both the photo and a question.' });
      return;
    }

    try {
      const { mimeType, data } = extractBase64(image);
      const systemInstruction =
        buildSystemInstruction(preferences || {}) +
        ' Answer concisely in 2 to 3 plain sentences with specific physical actions tied to this photo.';

      const historyText = Array.isArray(history)
        ? history
            .slice(-4)
            .map((m: any) => `${m.role === 'user' ? 'Photographer' : 'Coach'}: ${m.text}`)
            .join('\n')
        : '';

      const contextNote = analysis
        ? `Summary: ${analysis.scene?.summary || ''}. Top fix: ${analysis.topFix || ''}.`
        : '';

      const response = await callWithFastFailover(
        {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text: `${contextNote}\n${historyText ? `${historyText}\n` : ''}Question: ${question.trim()}`,
            },
          ],
        },
        { systemInstruction }
      );

      res.json({ answer: (response.text || 'Try shifting slightly toward softer side light and reframing.').trim() });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 4. Before / After comparison
  app.post('/api/coach/compare', async (req: Request, res: Response) => {
    const { beforeImage, afterImage, preferences } = req.body || {};
    if (!beforeImage || !afterImage) {
      res.status(400).json({ error: 'Both original and retake photos are required to compare.' });
      return;
    }

    try {
      const before = extractBase64(beforeImage);
      const after = extractBase64(afterImage);
      const systemInstruction = buildSystemInstruction(preferences || {});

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
        }
      );

      const parsed = parseJsonResponse(response.text);
      res.json({
        summary: String(parsed?.summary || 'Clear progress between the two frames.'),
        improvements: Array.isArray(parsed?.improvements) ? parsed.improvements.map(String) : [],
        nextTry: String(parsed?.nextTry || 'Take one more frame checking the background edges.'),
        beforeScore: clampScore(parsed?.beforeScore, 5),
        afterScore: clampScore(parsed?.afterScore, 7),
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Personalized practice challenges
  app.post('/api/coach/practice', async (req: Request, res: Response) => {
    const { issues, preferences } = req.body || {};

    try {
      const systemInstruction = buildSystemInstruction(preferences || {});
      const issueList =
        Array.isArray(issues) && issues.length > 0
          ? `Session issues:\n- ${issues.slice(0, 8).join('\n- ')}`
          : `Create 3 foundational ${preferences?.shootingMode || 'Portrait'} drills for ${preferences?.skillLevel || 'Beginner'} level.`;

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
        }
      );

      const parsed = parseJsonResponse(response.text);
      const list = Array.isArray(parsed?.challenges) ? parsed.challenges.slice(0, 3) : [];
      if (list.length === 0) {
        throw new Error('Model returned empty challenge list.');
      }

      res.json({
        challenges: list.map((c: any, idx: number) => ({
          id: String(c.id || `drill-${idx + 1}`),
          title: String(c.title || 'Practice frame study'),
          targetSkill: String(c.targetSkill || 'Composition'),
          brief: String(c.brief || ''),
          steps: Array.isArray(c.steps) ? c.steps.slice(0, 3).map(String) : [],
          targetCount: Math.max(2, Math.min(5, Number(c.targetCount) || 3)),
          completedCount: 0,
        })),
      });
    } catch (err) {
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`AAKSHA server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start AAKSHA server:', err);
  process.exit(1);
});
