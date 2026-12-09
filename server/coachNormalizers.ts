const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const MAX_IMAGE_CHARS = 7_500_000;

export class ClientValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function clamp01(val: unknown, fallback = 0.5): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(0.02, Math.min(0.98, n));
}

export function clampScore(val: unknown, fallback = 6): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(1, Math.min(10, n));
}

function normalizeBox(rawBox: unknown): { x: number; y: number; w: number; h: number } {
  const b = isRecord(rawBox) ? rawBox : {};
  const x = clamp01(b.x, 0.25);
  const y = clamp01(b.y, 0.2);
  const rawW = typeof b.w === 'number' && Number.isFinite(b.w) ? b.w : 0.45;
  const rawH = typeof b.h === 'number' && Number.isFinite(b.h) ? b.h : 0.5;
  const w = Math.max(0.08, Math.min(1 - x, rawW));
  const h = Math.max(0.08, Math.min(1 - y, rawH));
  return { x, y, w, h };
}

export function validateAndNormalizeAnalysis(raw: unknown) {
  if (!isRecord(raw)) {
    throw new Error('Model returned non-object analysis payload.');
  }

  const lightingRaw = isRecord(raw.lighting) ? raw.lighting : {};
  const compRaw = isRecord(raw.composition) ? raw.composition : {};
  const cameraRaw = isRecord(raw.camera) ? raw.camera : {};
  const poseRaw = isRecord(raw.pose) ? raw.pose : {};
  const sceneRaw = isRecord(raw.scene) ? raw.scene : {};

  const subBox = compRaw.subjectBox ?? { x: 0.3, y: 0.25, w: 0.4, h: 0.5 };
  const cropBox = compRaw.suggestedCrop ?? { x: 0.08, y: 0.08, w: 0.84, h: 0.84 };
  const sugPt = isRecord(compRaw.suggestedSubjectPoint)
    ? compRaw.suggestedSubjectPoint
    : { x: 0.34, y: 0.45 };
  const arrow = isRecord(lightingRaw.lightArrow)
    ? lightingRaw.lightArrow
    : { fromX: 0.15, fromY: 0.15, toX: 0.5, toY: 0.5 };

  const confidenceRaw = typeof raw.confidence === 'string' ? raw.confidence : 'medium';
  const confidenceVal: 'low' | 'medium' | 'high' =
    confidenceRaw === 'low' || confidenceRaw === 'high' ? confidenceRaw : 'medium';
  const poseApplicable = Boolean(poseRaw.applicable);

  const lightingFixes = Array.isArray(lightingRaw.fixes)
    ? lightingRaw.fixes.slice(0, 3).map(String)
    : [];
  const compFixes = Array.isArray(compRaw.fixes) ? compRaw.fixes.slice(0, 3).map(String) : [];

  return {
    scene: {
      type: String(sceneRaw.type || 'Scene'),
      summary: String(
        sceneRaw.summary || 'Photo reviewed for lighting, framing, and camera position.'
      ),
    },
    topFix: String(
      raw.topFix ||
        lightingFixes[0] ||
        compFixes[0] ||
        'Turn toward softer side light and level your frame.'
    ),
    lighting: {
      condition: String(lightingRaw.condition || 'Ambient light'),
      direction: String(lightingRaw.direction || 'Side'),
      quality: String(lightingRaw.quality || 'Moderate'),
      score: clampScore(lightingRaw.score, 6),
      explanation: String(
        lightingRaw.explanation || 'Check how the brightest light source falls across your subject.'
      ),
      fixes: lightingFixes,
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
      fixes: compFixes,
      shortNote: compRaw.shortNote ? String(compRaw.shortNote) : undefined,
    },
    camera: {
      score: clampScore(cameraRaw.score, 6),
      currentAngle: String(cameraRaw.currentAngle || 'Eye level'),
      suggestedAngle: String(cameraRaw.suggestedAngle || 'Adjusted eye level'),
      moveInstruction: String(
        cameraRaw.moveInstruction || 'Take one small step to simplify the background.'
      ),
      distanceAdvice: String(
        cameraRaw.distanceAdvice || 'Keep comfortable framing margin around the subject.'
      ),
    },
    pose: {
      applicable: poseApplicable,
      score: poseApplicable ? clampScore(poseRaw.score, 6) : 0,
      suggestions:
        poseApplicable && Array.isArray(poseRaw.suggestions)
          ? poseRaw.suggestions.slice(0, 3).map((item: unknown) => {
              const p = isRecord(item) ? item : {};
              return {
                name: String(p.name || 'Natural stance'),
                steps: Array.isArray(p.steps) ? p.steps.slice(0, 3).map(String) : [],
              };
            })
          : [],
    },
    confidence: confidenceVal,
    unclearReason: raw.unclearReason ? String(raw.unclearReason) : undefined,
  };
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
      throw new ClientValidationError(
        'Unsupported image format. Please use JPEG, PNG, or WebP.',
        400
      );
    }
    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    return { mimeType: normalizedMime, data: match[2].replace(/\s+/g, '') };
  }

  if (/^[A-Za-z0-9+/=\s]+$/.test(trimmed)) {
    return { mimeType: 'image/jpeg', data: trimmed.replace(/\s+/g, '') };
  }

  throw new ClientValidationError('Malformed image data. Please upload a valid photo.', 400);
}

export function parseJsonResponse(text: string | undefined): unknown {
  if (!text) {
    throw new Error('Empty response from Gemini.');
  }
  const cleaned = text
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    return JSON.parse(cleaned) as unknown;
  } catch {
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as unknown;
    }
    throw new Error('Could not parse JSON from Gemini response.');
  }
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (isRecord(err) && typeof err.message === 'string') return err.message;
  return String(err ?? 'Unknown error');
}

function getErrorStatus(err: unknown): number | undefined {
  if (isRecord(err) && typeof err.status === 'number') return err.status;
  return undefined;
}

export function mapApiError(err: unknown): { status: number; message: string } {
  if (err instanceof ClientValidationError) {
    return { status: err.status, message: err.message };
  }
  const msg = getErrorMessage(err);
  if (msg.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message:
        'Gemini API key is missing on the server. Set GEMINI_API_KEY in your environment variables.',
    };
  }
  if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('high demand')) {
    return {
      status: 503,
      message: 'Gemini is experiencing a brief traffic spike right now. Wait a moment and tap Retry.',
    };
  }
  if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'Coaching requests are temporarily rate-limited. Wait a few seconds and retry.',
    };
  }
  if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
    return {
      status: 403,
      message: 'API key was rejected by Gemini. Verify your GEMINI_API_KEY setting.',
    };
  }
  return { status: 502, message: 'Could not reach Gemini cleanly. Tap Retry to try again.' };
}

export function isRateLimitError(err: unknown): boolean {
  const msg = getErrorMessage(err);
  const status = getErrorStatus(err);
  return (
    status === 429 ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.toLowerCase().includes('quota') ||
    msg.toLowerCase().includes('rate limit')
  );
}

export function parseRetryDelayMs(err: unknown): number {
  const msg = getErrorMessage(err);
  const secMatch = /retry(?:Delay| in| after)[^0-9]*([0-9]+(?:\.[0-9]+)?)\s*s/i.exec(msg);
  if (secMatch) {
    const ms = Math.round(parseFloat(secMatch[1]) * 1000);
    return Math.max(12000, Math.min(60000, ms));
  }
  return 28000;
}

export function isTransientServerError(err: unknown): boolean {
  const msg = getErrorMessage(err);
  const status = getErrorStatus(err);
  return (
    status === 503 ||
    status === 500 ||
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('high demand') ||
    msg.includes('Empty text')
  );
}
