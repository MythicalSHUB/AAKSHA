import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  clearCoachRuntimeState,
  handleCoachApiRequest,
  makeCacheKey,
  resetRateLimitState,
  setAiClientFactoryForTests,
} from '../server/coachHandlers.ts';
import { createApiApp } from '../server.ts';
import netlifyHandler from '../netlify/functions/api.ts';

function makeValidAnalysisJson(summary: string, topFix: string) {
  return JSON.stringify({
    scene: { type: 'Portrait', summary },
    topFix,
    lighting: {
      condition: 'Side window light',
      direction: 'Left',
      quality: 'Soft',
      score: 8,
      explanation: 'Gentle directional falloff across the subject.',
      fixes: ['Step one pace toward the window'],
      lightArrow: { fromX: 0.15, fromY: 0.25, toX: 0.52, toY: 0.45 },
    },
    composition: {
      score: 7,
      subjectBox: { x: 0.3, y: 0.2, w: 0.4, h: 0.55 },
      suggestedSubjectPoint: { x: 0.34, y: 0.42 },
      horizonTiltDeg: 1.5,
      suggestedCrop: { x: 0.06, y: 0.06, w: 0.88, h: 0.88 },
      issues: ['Slight horizon slant'],
      fixes: ['Align doorframe vertically'],
      shortNote: 'level frame slightly',
    },
    camera: {
      score: 8,
      currentAngle: 'Eye level',
      suggestedAngle: 'Chest height',
      moveInstruction: 'Lower camera 15 cm for balanced perspective.',
      distanceAdvice: 'Keep one pace of breathing room.',
    },
    pose: {
      applicable: true,
      score: 8,
      suggestions: [{ name: '45-degree turn', steps: ['Angle shoulders toward light', 'Relax chin slightly'] }],
    },
    confidence: 'high',
  });
}

describe('End-to-End Gemini Coaching Flows, Cache Integrity & Anti-Spoof Rate Limiting', () => {
  beforeEach(() => {
    resetRateLimitState();
    clearCoachRuntimeState();
    setAiClientFactoryForTests(null);
  });

  afterEach(() => {
    setAiClientFactoryForTests(null);
    clearCoachRuntimeState();
    resetRateLimitState();
  });

  it('prevents cache collisions between two large images sharing identical length, header, and trailer', async () => {
    const header = 'A'.repeat(5000);
    const trailer = 'Z'.repeat(1000);
    const imgA = `data:image/jpeg;base64,${header}${'B'.repeat(2000)}${trailer}`;
    const imgB = `data:image/jpeg;base64,${header}${'C'.repeat(2000)}${trailer}`;

    assert.equal(imgA.length, imgB.length);
    assert.notEqual(makeCacheKey('analyze', imgA, {}), makeCacheKey('analyze', imgB, {}));

    let callCount = 0;
    setAiClientFactoryForTests(() => ({
      models: {
        generateContent: async () => {
          callCount += 1;
          return {
            text: makeValidAnalysisJson(`Photo ${callCount}`, `Fix ${callCount}`),
          };
        },
      },
    }));

    const first = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: imgA });
    const second = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: imgB });
    const cachedRepeat = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: imgA });

    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(cachedRepeat.status, 200);
    assert.equal((first.body.scene as { summary: string }).summary, 'Photo 1');
    assert.equal((second.body.scene as { summary: string }).summary, 'Photo 2');
    assert.equal((cachedRepeat.body.scene as { summary: string }).summary, 'Photo 1');
    assert.equal(callCount, 2);
  });

  it('invalidates cached entries AND prevents in-flight requests from repopulating cache after Clear Session', async () => {
    const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD=';
    let callCount = 0;
    let releaseFirst!: () => void;
    const firstGate = new Promise<void>((resolve) => {
      releaseFirst = resolve;
    });

    setAiClientFactoryForTests(() => ({
      models: {
        generateContent: async () => {
          callCount += 1;
          if (callCount === 1) {
            await firstGate;
          }
          return {
            text: makeValidAnalysisJson(`Run ${callCount}`, `Fix ${callCount}`),
          };
        },
      },
    }));

    // Start analysis, then trigger Clear Session while analysis is still in flight
    const inFlightPromise = handleCoachApiRequest('POST', '/api/coach/analyze', { image: img });
    await new Promise((r) => setTimeout(r, 25));
    const clearRes = await handleCoachApiRequest('POST', '/api/coach/clear', {});
    assert.equal(clearRes.status, 200);

    // Let first request finish — epoch guard must prevent it from caching stale data
    releaseFirst();
    const firstResult = await inFlightPromise;
    assert.equal(firstResult.status, 200);
    assert.equal((firstResult.body.scene as { summary: string }).summary, 'Run 1');

    // Subsequent identical request must NOT receive Run 1 from cache
    const secondResult = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: img });
    assert.equal(secondResult.status, 200);
    assert.equal((secondResult.body.scene as { summary: string }).summary, 'Run 2');
    assert.equal(callCount, 2);
  });

  it('executes live-tip, followup, compare, and practice endpoints cleanly end-to-end', async () => {
    const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    setAiClientFactoryForTests(() => ({
      models: {
        generateContent: async ({ contents }: { contents?: unknown }) => {
          const textBlob = typeof contents === 'string' ? contents : JSON.stringify(contents);
          if (textBlob.includes('live viewfinder')) {
            return {
              text: JSON.stringify({
                tip: 'Step one pace left toward window light.',
                focusArea: 'light',
                point: { x: 0.35, y: 0.4 },
              }),
            };
          }
          if (textBlob.includes('Compare Photo 1')) {
            return {
              text: JSON.stringify({
                summary: 'Noticeably cleaner face light and level horizon.',
                improvements: ['Soft 45-degree side light', 'Level doorway frame'],
                nextTry: 'Step back slightly for headroom.',
                beforeScore: 5,
                afterScore: 9,
              }),
            };
          }
          if (textBlob.includes('practice challenges')) {
            return {
              text: JSON.stringify({
                challenges: [
                  {
                    id: 'd1',
                    title: 'Window side-light study',
                    targetSkill: 'Lighting',
                    brief: 'Shoot 3 frames at 45 degrees to a window.',
                    steps: ['Turn 45 degrees', 'Tap face to expose'],
                    targetCount: 3,
                  },
                ],
              }),
            };
          }
          return { text: 'Lower your camera to chest height and align the doorway vertically.' };
        },
      },
    }));

    const live = await handleCoachApiRequest('POST', '/api/coach/live-tip', { image: img });
    assert.equal(live.status, 200);
    assert.equal(live.body.focusArea, 'light');

    const followUp = await handleCoachApiRequest('POST', '/api/coach/followup', {
      image: img,
      question: 'How do I fix the doorway behind me?',
      history: [{ role: 'user', text: 'Earlier note' }],
    });
    assert.equal(followUp.status, 200);
    assert.match(String(followUp.body.answer), /chest height/i);

    const compare = await handleCoachApiRequest('POST', '/api/coach/compare', {
      beforeImage: img,
      afterImage: img,
    });
    assert.equal(compare.status, 200);
    assert.equal(compare.body.beforeScore, 5);
    assert.equal(compare.body.afterScore, 9);

    const practice = await handleCoachApiRequest('POST', '/api/coach/practice', {
      issues: ['Backlit portrait'],
    });
    assert.equal(practice.status, 200);
    assert.equal((practice.body.challenges as unknown[]).length, 1);
  });

  it('automatically fails over to the backup Gemini model on 429 and aborts immediately on 403 auth errors', async () => {
    const img = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const triedModels: string[] = [];

    setAiClientFactoryForTests(() => ({
      models: {
        generateContent: async ({ model }: { model: string }) => {
          triedModels.push(model);
          if (triedModels.length === 1) {
            const err = Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
            throw err;
          }
          return { text: makeValidAnalysisJson('Failover succeeded', 'Hold steady') };
        },
      },
    }));

    const failoverRes = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: img });
    assert.equal(failoverRes.status, 200);
    assert.equal(triedModels.length, 2);
    assert.notEqual(triedModels[0], triedModels[1]);

    // Now test 403 immediate abort without retrying
    clearCoachRuntimeState();
    let authCalls = 0;
    setAiClientFactoryForTests(() => ({
      models: {
        generateContent: async () => {
          authCalls += 1;
          throw new Error('403 API_KEY_INVALID');
        },
      },
    }));

    const authRes = await handleCoachApiRequest('POST', '/api/coach/analyze', { image: img });
    assert.equal(authRes.status, 403);
    assert.equal(authCalls, 1);
  });

  it('cannot bypass Express rate limiting by spoofing X-Forwarded-For headers', async () => {
    const app = createApiApp();
    const server = http.createServer(app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));

    try {
      const { port } = server.address() as AddressInfo;
      const baseUrl = `http://127.0.0.1:${port}`;

      // Send 45 requests rotating a different spoofed X-Forwarded-For IP every time
      for (let i = 0; i < 45; i++) {
        const res = await fetch(`${baseUrl}/api/coach/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': `203.0.113.${(i % 250) + 1}`,
          },
          body: JSON.stringify({}),
        });
        assert.equal(res.status, 400);
      }

      // 46th request with yet another spoofed X-Forwarded-For MUST still be rate-limited (429)
      const blocked = await fetch(`${baseUrl}/api/coach/analyze`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-For': '198.51.100.99',
        },
        body: JSON.stringify({}),
      });
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
      assert.equal(blocked.headers.get('cache-control'), 'no-store');
      assert.equal(blocked.headers.get('x-content-type-options'), 'nosniff');
      assert.match(blocked.headers.get('permissions-policy') || '', /microphone=\(\)/);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('cannot bypass Netlify Function rate limiting by spoofing X-Forwarded-For headers', async () => {
    for (let i = 0; i < 45; i++) {
      const req = new Request('https://aaksha.netlify.app/api/coach/analyze', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': `203.0.113.${(i % 250) + 1}`,
        },
        body: '{}',
      });
      const res = await netlifyHandler(req);
      assert.equal(res.status, 400);
    }

    const blockedReq = new Request('https://aaksha.netlify.app/api/coach/analyze', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '198.51.100.42',
      },
      body: '{}',
    });
    const blockedRes = await netlifyHandler(blockedReq);
    assert.equal(blockedRes.status, 429);
    assert.ok(Number(blockedRes.headers.get('retry-after')) >= 1);
  });
});
