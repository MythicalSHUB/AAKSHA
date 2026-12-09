import { Type } from '@google/genai';

export interface CoachPrefsPayload {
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

export const fullAnalysisSchema = {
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

export const liveTipSchema = {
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
};

export const compareSchema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    improvements: { type: Type.ARRAY, items: { type: Type.STRING } },
    nextTry: { type: Type.STRING },
    beforeScore: { type: Type.INTEGER },
    afterScore: { type: Type.INTEGER },
  },
  required: ['summary', 'improvements', 'nextTry', 'beforeScore', 'afterScore'],
};

export const practiceSchema = {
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
};
