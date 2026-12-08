import 'dotenv/config';
import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MODEL_NAME = 'gemini-4-hydrogen';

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
      ? 'Use plain, everyday words. Avoid camera jargon (say "tap to brighten" or "take two steps back" rather than "exposure compensation" or "focal length").'
      : skill === 'Hobbyist'
        ? 'Use clear practical photography terms with brief context (e.g., rule of thirds, side light, leading lines, slight exposure adjustment).'
        : 'Speak peer-to-peer using precise photographic craft terms (exposure compensation, focal length compression, key-to-fill ratio, micro-contrast, negative space).';

  const langGuide =
    language === 'Hindi'
      ? 'Write ALL user-facing text values (summary, topFix, explanations, fixes, pose names, pose steps, tips, shortNote, answers) in natural Hindi (Devanagari script). Keep JSON property keys in English.'
      : language === 'Marathi'
        ? 'Write ALL user-facing text values (summary, topFix, explanations, fixes, pose names, pose steps, tips, shortNote, answers) in natural Marathi (Devanagari script). Keep JSON property keys in English.'
        : 'Write ALL user-facing text values in plain, active-voice English.';

  return [
    'You are AAKSHA, a friendly, observant, expert photography coach.',
    `Tailor every recommendation to the user's shooting mode (${mode}), skill level (${skill}), preferred look (${style}), and language (${language}).`,
    skillGuide,
    langGuide,
    'Always give concrete physical actions: where to step, how high to hold the phone, which way to turn toward the light, or what to move out of the edge of the frame.',
    'Scores (1 to 10) rate photographic technique ONLY (lighting, framing, camera placement, and pose craft) — NEVER the person.',
    'STRICT ETHICS RULE: Never comment on, evaluate, or score attractiveness, facial features, body shape, skin tone, weight, age, ethnicity, or clothing. Never identify people. If the user asks for any judgment about appearance or identity, politely redirect the conversation strictly to light, framing, camera angle, and pose.',
    'If the photo is too dark, overly blurry, or obstructed to judge reliably, set confidence to "low" and tell the user clearly what is needed (more light, steadier hand, cleaner lens) instead of guessing.',
  ].join(' ');
}

const fullAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    scene: {
      type: Type.OBJECT,
      properties: {
        type: { type: Type.STRING, description: 'Short scene type label, e.g. Indoor backlit portrait or Coastal landscape' },
        summary: { type: Type.STRING, description: 'One plain sentence describing what is happening in the frame.' },
      },
      required: ['type', 'summary'],
    },
    topFix: {
      type: Type.STRING,
      description: 'The single highest-impact physical adjustment to try next (max 18 words).',
    },
    lighting: {
      type: Type.OBJECT,
      properties: {
        condition: { type: Type.STRING, description: 'e.g. Strong backlight, Soft window side light, Flat overhead light' },
        direction: { type: Type.STRING, description: 'Where the main light comes from relative to the subject.' },
        quality: { type: Type.STRING, description: 'e.g. Harsh, Diffused, Even, Directional' },
        score: { type: Type.INTEGER, description: 'Technique score from 1 to 10.' },
        explanation: { type: Type.STRING, description: 'Plain description of how light currently hits the subject.' },
        fixes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '1 to 3 concrete lighting actions.',
        },
        lightArrow: {
          type: Type.OBJECT,
          description: 'Normalized 0-1 coordinates for an arrow showing primary light direction across the photo.',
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
        score: { type: Type.INTEGER, description: 'Technique score from 1 to 10.' },
        subjectBox: {
          type: Type.OBJECT,
          description: 'Normalized 0-1 bounding box around the main subject.',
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
          description: 'Normalized 0-1 point where the subject center should ideally sit.',
          properties: {
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
          },
          required: ['x', 'y'],
        },
        horizonTiltDeg: {
          type: Type.NUMBER,
          description: 'Estimated horizon tilt in degrees (-20 to +20, 0 if level or not applicable). Positive means sloping down to the right.',
        },
        suggestedCrop: {
          type: Type.OBJECT,
          description: 'Normalized 0-1 box for an improved tighter or cleaner crop.',
          properties: {
            x: { type: Type.NUMBER },
            y: { type: Type.NUMBER },
            w: { type: Type.NUMBER },
            h: { type: Type.NUMBER },
          },
          required: ['x', 'y', 'w', 'h'],
        },
        issues: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '1 to 3 clear framing issues noticed.',
        },
        fixes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: '1 to 3 concrete framing fixes.',
        },
        shortNote: {
          type: Type.STRING,
          description: 'Very short 3 to 5 word handwritten grease-pencil note for the frame, e.g. "shift left a third" or "level the sea line".',
        },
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
        score: { type: Type.INTEGER, description: 'Technique score from 1 to 10.' },
        currentAngle: { type: Type.STRING, description: 'Current camera angle and height.' },
        suggestedAngle: { type: Type.STRING, description: 'Better camera angle and height.' },
        moveInstruction: { type: Type.STRING, description: 'Concrete physical movement for the photographer.' },
        distanceAdvice: { type: Type.STRING, description: 'Step closer, step back, or focal framing guidance.' },
      },
      required: ['score', 'currentAngle', 'suggestedAngle', 'moveInstruction', 'distanceAdvice'],
    },
    pose: {
      type: Type.OBJECT,
      properties: {
        applicable: { type: Type.BOOLEAN, description: 'True ONLY if one or more people are the subject of the photo.' },
        score: { type: Type.INTEGER, description: 'Pose craft score 1 to 10 (use 0 if not applicable).' },
        suggestions: {
          type: Type.ARRAY,
          description: '2 to 3 named pose ideas matched to this exact scene, each with 3 short actionable steps. Empty array if not applicable.',
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['name', 'steps'],
          },
        },
      },
      required: ['applicable', 'score', 'suggestions'],
    },
    confidence: {
      type: Type.STRING,
      description: 'Must be "low", "medium", or "high".',
    },
    unclearReason: {
      type: Type.STRING,
      description: 'Optional note if confidence is low, explaining what is needed (more light, steadier hand).',
    },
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
  if (!d.scene?.summary || !d.topFix || !d.lighting || !d.composition || !d.camera || !d.pose) {
    throw new Error('Analysis payload is missing required sections.');
  }

  const subBox = d.composition.subjectBox || { x: 0.3, y: 0.25, w: 0.4, h: 0.5 };
  const cropBox = d.composition.suggestedCrop || { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
  const sugPt = d.composition.suggestedSubjectPoint || { x: 0.34, y: 0.45 };
  const arrow = d.lighting.lightArrow || { fromX: 0.15, fromY: 0.15, toX: 0.5, toY: 0.5 };

  const normalizeBox = (b: any) => {
    const x = clamp01(b?.x, 0.25);
    const y = clamp01(b?.y, 0.2);
    const w = Math.max(0.08, Math.min(1 - x, typeof b?.w === 'number' ? b.w : 0.45));
    const h = Math.max(0.08, Math.min(1 - y, typeof b?.h === 'number' ? b.h : 0.5));
    return { x, y, w, h };
  };

  const confidenceVal = ['low', 'medium', 'high'].includes(d.confidence) ? d.confidence : 'medium';

  return {
    scene: {
      type: String(d.scene.type || 'Scene'),
      summary: String(d.scene.summary),
    },
    topFix: String(d.topFix),
    lighting: {
      condition: String(d.lighting.condition || 'Ambient light'),
      direction: String(d.lighting.direction || 'Front'),
      quality: String(d.lighting.quality || 'Moderate'),
      score: clampScore(d.lighting.score, 6),
      explanation: String(d.lighting.explanation || ''),
      fixes: Array.isArray(d.lighting.fixes) ? d.lighting.fixes.slice(0, 3).map(String) : [],
      lightArrow: {
        fromX: clamp01(arrow.fromX, 0.15),
        fromY: clamp01(arrow.fromY, 0.15),
        toX: clamp01(arrow.toX, 0.5),
        toY: clamp01(arrow.toY, 0.48),
      },
    },
    composition: {
      score: clampScore(d.composition.score, 6),
      subjectBox: normalizeBox(subBox),
      suggestedSubjectPoint: {
        x: clamp01(sugPt.x, 0.35),
        y: clamp01(sugPt.y, 0.45),
      },
      horizonTiltDeg:
        typeof d.composition.horizonTiltDeg === 'number' && Number.isFinite(d.composition.horizonTiltDeg)
          ? Math.max(-25, Math.min(25, Number(d.composition.horizonTiltDeg.toFixed(1))))
          : 0,
      suggestedCrop: normalizeBox(cropBox),
      issues: Array.isArray(d.composition.issues) ? d.composition.issues.slice(0, 3).map(String) : [],
      fixes: Array.isArray(d.composition.fixes) ? d.composition.fixes.slice(0, 3).map(String) : [],
      shortNote: d.composition.shortNote ? String(d.composition.shortNote) : undefined,
    },
    camera: {
      score: clampScore(d.camera.score, 6),
      currentAngle: String(d.camera.currentAngle || 'Eye level'),
      suggestedAngle: String(d.camera.suggestedAngle || 'Adjusted eye level'),
      moveInstruction: String(d.camera.moveInstruction || ''),
      distanceAdvice: String(d.camera.distanceAdvice || ''),
    },
    pose: {
      applicable: Boolean(d.pose.applicable),
      score: d.pose.applicable ? clampScore(d.pose.score, 6) : 0,
      suggestions:
        d.pose.applicable && Array.isArray(d.pose.suggestions)
          ? d.pose.suggestions.slice(0, 3).map((p: any) => ({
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
  return JSON.parse(cleaned);
}

function mapApiError(err: any): { status: number; message: string } {
  const msg = String(err?.message || err || 'Unknown error');
  if (msg.includes('GEMINI_API_KEY')) {
    return { status: 500, message: 'Gemini API key is missing on the server. Check Settings > Secrets.' };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return { status: 429, message: 'Coaching requests are temporarily rate-limited. Wait a few seconds and try again.' };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'API key was rejected by Gemini. Verify your key in Settings > Secrets.' };
  }
  return { status: 502, message: 'Could not reach the coaching model cleanly. Please try again.' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, model: MODEL_NAME });
  });

  // 1. Full structured photo analysis with 1 automatic retry on schema/parse failure
  app.post('/api/coach/analyze', async (req: Request, res: Response) => {
    const { image, preferences } = req.body || {};
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Missing image data for analysis.' });
      return;
    }

    const { mimeType, data } = extractBase64(image);
    const systemInstruction = buildSystemInstruction(preferences || {});

    const promptText =
      'Inspect this photograph carefully as a working photo editor marking a contact sheet. ' +
      'Provide exact normalized 0-1 coordinates for subjectBox, suggestedSubjectPoint, suggestedCrop, and lightArrow. ' +
      'Estimate horizonTiltDeg accurately (positive if the horizon slopes downward to the right, negative if upward to the right, 0 if level or no horizon). ' +
      'Keep every instruction concrete, physical, and concise.';

    let lastErr: any = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const ai = getAiClient();
        const response = await ai.models.generateContent({
          model: MODEL_NAME,
          contents: {
            parts: [
              { inlineData: { mimeType, data } },
              { text: promptText },
            ],
          },
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: fullAnalysisSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          },
        });

        const parsed = parseJsonResponse(response.text);
        const validated = validateAndNormalizeAnalysis(parsed);
        res.json(validated);
        return;
      } catch (err) {
        lastErr = err;
        console.error(`[analyze] attempt ${attempt + 1} failed:`, err);
      }
    }

    const mapped = mapApiError(lastErr);
    res.status(mapped.status).json({ error: mapped.message });
  });

  // 2. Live coach 4-second viewfinder tip (fast, max 12 words)
  app.post('/api/coach/live-tip', async (req: Request, res: Response) => {
    const { image, preferences, previousTip } = req.body || {};
    if (!image || typeof image !== 'string') {
      res.status(400).json({ error: 'Missing viewfinder frame.' });
      return;
    }

    try {
      const ai = getAiClient();
      const { mimeType, data } = extractBase64(image);
      const systemInstruction = buildSystemInstruction(preferences || {});

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text:
                'Give ONE immediate, concrete physical adjustment for this live camera viewfinder in MAXIMUM 12 words. ' +
                (previousTip ? `Avoid repeating this exact previous tip unless still urgent: "${previousTip}". ` : '') +
                'Return a normalized 0-1 focal point where the photographer should look.',
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tip: { type: Type.STRING, description: 'Max 12 words, concrete physical action.' },
              focusArea: { type: Type.STRING, description: 'One of: light, framing, camera, pose, steady' },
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
      });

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
      console.error('[live-tip] error:', err);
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
      const ai = getAiClient();
      const { mimeType, data } = extractBase64(image);
      const systemInstruction =
        buildSystemInstruction(preferences || {}) +
        ' Answer concisely in 2 to 4 plain sentences with specific physical actions tied to this photo.';

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: any) => `${m.role === 'user' ? 'Photographer' : 'Coach'}: ${m.text}`)
            .join('\n')
        : '';

      const contextNote = analysis
        ? `Previous analysis summary: ${analysis.scene?.summary || ''}. Top fix: ${analysis.topFix || ''}. Lighting: ${analysis.lighting?.condition || ''}.`
        : '';

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { inlineData: { mimeType, data } },
            {
              text: `${contextNote}\n${historyText ? `Recent Q&A:\n${historyText}\n` : ''}Photographer's follow-up question: ${question.trim()}`,
            },
          ],
        },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      res.json({ answer: (response.text || 'Try shifting slightly toward softer side light and reframing.').trim() });
    } catch (err) {
      console.error('[followup] error:', err);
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
      const ai = getAiClient();
      const before = extractBase64(beforeImage);
      const after = extractBase64(afterImage);
      const systemInstruction = buildSystemInstruction(preferences || {});

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: {
          parts: [
            { text: 'Photo 1 (Original):' },
            { inlineData: { mimeType: before.mimeType, data: before.data } },
            { text: 'Photo 2 (Retake):' },
            { inlineData: { mimeType: after.mimeType, data: after.data } },
            {
              text:
                'Compare Photo 1 (Original) against Photo 2 (Retake) purely on photographic technique (lighting, framing, horizon, camera angle, pose). ' +
                'List 2 to 4 concrete things that improved, give an overall technique score (1-10) for each photo, and suggest one clear next thing to try.',
            },
          ],
        },
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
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
      });

      const parsed = parseJsonResponse(response.text);
      res.json({
        summary: String(parsed?.summary || 'Clear progress between the two frames.'),
        improvements: Array.isArray(parsed?.improvements) ? parsed.improvements.map(String) : [],
        nextTry: String(parsed?.nextTry || 'Take one more frame checking the background edges.'),
        beforeScore: clampScore(parsed?.beforeScore, 5),
        afterScore: clampScore(parsed?.afterScore, 7),
      });
    } catch (err) {
      console.error('[compare] error:', err);
      const mapped = mapApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Personalized practice challenges based on session issues
  app.post('/api/coach/practice', async (req: Request, res: Response) => {
    const { issues, preferences } = req.body || {};

    try {
      const ai = getAiClient();
      const systemInstruction = buildSystemInstruction(preferences || {});
      const issueList =
        Array.isArray(issues) && issues.length > 0
          ? `Frequent issues spotted in this session:\n- ${issues.slice(0, 10).join('\n- ')}`
          : `No photos analyzed yet this session. Create 3 practical foundational drills for ${preferences?.shootingMode || 'Portrait'} photography at ${preferences?.skillLevel || 'Beginner'} level.`;

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${issueList}\n\nDesign exactly 3 focused, hands-on photography practice challenges. Each challenge should be actionable with a phone right now and target a specific habit (light, framing, angle, or pose).`,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              challenges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    title: { type: Type.STRING, description: 'Concrete mission title, e.g. Shoot 3 portraits with window light to your side' },
                    targetSkill: { type: Type.STRING, description: 'e.g. Side lighting, Level horizons, Cleaner framing' },
                    brief: { type: Type.STRING, description: 'One concise sentence on why this drill helps.' },
                    steps: { type: Type.ARRAY, items: { type: Type.STRING } },
                    targetCount: { type: Type.INTEGER, description: 'Number of frames to shoot, typically 3 to 5.' },
                  },
                  required: ['id', 'title', 'targetSkill', 'brief', 'steps', 'targetCount'],
                },
              },
            },
            required: ['challenges'],
          },
        },
      });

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
      console.error('[practice] error:', err);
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
