import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePhoto,
  askFollowUpQuestion,
  clearServerSessionCache,
  comparePhotos,
  fetchLiveCoachTip,
  generatePracticeChallenges,
  isValidAnalysis,
} from '../src/lib/gemini.ts';
import { DEFAULT_PREFERENCES, type PhotoAnalysisResult, type UserPreferences } from '../src/types.ts';

const SAMPLE_PREFS: UserPreferences = {
  ...DEFAULT_PREFERENCES,
  consentGiven: true,
};

const VALID_ANALYSIS: PhotoAnalysisResult = {
  scene: { type: 'Portrait', summary: 'Window-lit portrait indoors.' },
  topFix: 'Turn 30 degrees toward the window.',
  lighting: {
    condition: 'Backlit',
    direction: 'Behind',
    quality: 'Harsh',
    score: 5,
    explanation: 'Bright doorway behind subject lowers face contrast.',
    fixes: ['Turn 45 degrees toward window light'],
    lightArrow: { fromX: 0.5, fromY: 0.1, toX: 0.5, toY: 0.45 },
  },
  composition: {
    score: 6,
    subjectBox: { x: 0.3, y: 0.2, w: 0.4, h: 0.5 },
    suggestedSubjectPoint: { x: 0.66, y: 0.42 },
    horizonTiltDeg: 2.5,
    suggestedCrop: { x: 0.08, y: 0.06, w: 0.84, h: 0.88 },
    issues: ['Slightly centered subject'],
    fixes: ['Shift subject toward right third'],
    shortNote: 'move to right third',
  },
  camera: {
    score: 7,
    currentAngle: 'Eye level',
    suggestedAngle: 'Chest height',
    moveInstruction: 'Step two paces left and lower camera slightly.',
    distanceAdvice: 'Hold steady distance.',
  },
  pose: {
    applicable: true,
    score: 7,
    suggestions: [{ name: 'Relaxed turn', steps: ['Angle shoulders 30°', 'Relax hands'] }],
  },
  confidence: 'high',
};

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function mockFetchResponse(status: number, payload: unknown, rawTextOverride?: string) {
  let capturedUrl = '';
  let capturedInit: RequestInit | undefined;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    capturedUrl = typeof input === 'string' ? input : input.toString();
    capturedInit = init;
    const text = rawTextOverride !== undefined ? rawTextOverride : JSON.stringify(payload);
    return {
      ok: status >= 200 && status < 300,
      status,
      text: async () => text,
    } as Response;
  }) as typeof fetch;
  return () => ({ url: capturedUrl, init: capturedInit });
}

describe('Frontend Gemini API Client (src/lib/gemini.ts)', () => {
  it('validates analysis structure via isValidAnalysis runtime guard', () => {
    assert.equal(isValidAnalysis(VALID_ANALYSIS), true);
    assert.equal(isValidAnalysis(null), false);
    assert.equal(isValidAnalysis({}), false);
    assert.equal(isValidAnalysis({ ...VALID_ANALYSIS, lighting: { score: 'bad' } }), false);
    assert.equal(isValidAnalysis({ ...VALID_ANALYSIS, pose: { applicable: 'yes' } }), false);
  });

  it('posts analyzePhoto payload and returns validated analysis result', async () => {
    const getCapture = mockFetchResponse(200, VALID_ANALYSIS);
    const result = await analyzePhoto('data:image/jpeg;base64,AAAA', SAMPLE_PREFS);
    const captured = getCapture();

    assert.equal(captured.url, '/api/coach/analyze');
    assert.equal(captured.init?.method, 'POST');
    assert.equal(result.topFix, VALID_ANALYSIS.topFix);
    assert.equal(result.lighting.score, 5);
  });

  it('rejects analyzePhoto when server returns malformed analysis shape', async () => {
    mockFetchResponse(200, { unexpected: true });
    await assert.rejects(
      () => analyzePhoto('data:image/jpeg;base64,AAAA', SAMPLE_PREFS),
      /unexpected format/i
    );
  });

  it('surfaces server error message on 429 and 503 failures', async () => {
    mockFetchResponse(429, { error: 'Rate limited. Wait 10 seconds.' });
    await assert.rejects(
      () => fetchLiveCoachTip('data:image/jpeg;base64,AAAA', SAMPLE_PREFS, 'Hold steady'),
      /Rate limited\. Wait 10 seconds\./
    );

    mockFetchResponse(503, null, '');
    await assert.rejects(
      () => comparePhotos('data:image/jpeg;base64,AA', 'data:image/jpeg;base64,BB', SAMPLE_PREFS),
      /Request failed \(503\)/
    );
  });

  it('handles askFollowUpQuestion, comparePhotos, and generatePracticeChallenges end-to-end', async () => {
    mockFetchResponse(200, { answer: 'Take one step left toward the soft window.' });
    const answer = await askFollowUpQuestion(
      'data:image/jpeg;base64,AA',
      'How do I fix shadows?',
      VALID_ANALYSIS,
      [],
      SAMPLE_PREFS
    );
    assert.match(answer, /soft window/i);

    mockFetchResponse(200, {
      summary: 'Cleaner lighting and level horizon.',
      improvements: ['Balanced face exposure'],
      nextTry: 'Check background corners',
      beforeScore: 5,
      afterScore: 9,
    });
    const comparison = await comparePhotos(
      'data:image/jpeg;base64,AA',
      'data:image/jpeg;base64,BB',
      SAMPLE_PREFS
    );
    assert.equal(comparison.afterScore, 9);

    mockFetchResponse(200, {
      challenges: [
        {
          id: 'd1',
          title: 'Window 45° Drill',
          targetSkill: 'Lighting',
          brief: 'Practice side light.',
          steps: ['Stand near window'],
          targetCount: 3,
          completedCount: 0,
        },
      ],
    });
    const challenges = await generatePracticeChallenges(['Backlit face'], SAMPLE_PREFS);
    assert.equal(challenges.length, 1);
    assert.equal(challenges[0].title, 'Window 45° Drill');
  });

  it('clearServerSessionCache calls POST /api/coach/clear and swallows network errors gracefully', async () => {
    const getCapture = mockFetchResponse(200, { ok: true });
    await clearServerSessionCache();
    assert.equal(getCapture().url, '/api/coach/clear');
    assert.equal(getCapture().init?.method, 'POST');

    globalThis.fetch = (async () => {
      throw new Error('Network offline');
    }) as typeof fetch;
    await assert.doesNotReject(() => clearServerSessionCache());
  });
});
