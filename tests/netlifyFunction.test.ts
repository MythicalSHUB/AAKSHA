import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import handler, { config } from '../netlify/functions/api.ts';
import { resetRateLimitState } from '../server/coachHandlers.ts';

describe('Netlify Functions v2 Serverless API Adapter', () => {
  beforeEach(() => {
    resetRateLimitState();
  });

  it('exports wildcard /api/* path configuration', () => {
    assert.equal(config.path, '/api/*');
  });

  it('serves GET /api/health with JSON and strict no-store headers', async () => {
    const req = new Request('https://aaksha.netlify.app/api/health', { method: 'GET' });
    const res = await handler(req);
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /application\/json/);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');

    const json = (await res.json()) as { ok: boolean };
    assert.equal(json.ok, true);
  });

  it('normalizes direct /.netlify/functions/api/* invocations cleanly', async () => {
    const req = new Request('https://aaksha.netlify.app/.netlify/functions/api/health', {
      method: 'GET',
    });
    const res = await handler(req);
    assert.equal(res.status, 200);
  });

  it('rejects malformed JSON with 400 and oversized payloads with 413', async () => {
    const badJsonReq = new Request('https://aaksha.netlify.app/api/coach/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{invalid-json',
    });
    const badJsonRes = await handler(badJsonReq);
    assert.equal(badJsonRes.status, 400);

    const oversizedReq = new Request('https://aaksha.netlify.app/api/coach/analyze', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'content-length': String(6_000_000),
      },
      body: '{}',
    });
    const oversizedRes = await handler(oversizedReq);
    assert.equal(oversizedRes.status, 413);
  });

  it('allows empty POST body for /api/coach/clear and rejects invalid methods', async () => {
    const clearReq = new Request('https://aaksha.netlify.app/api/coach/clear', {
      method: 'POST',
    });
    const clearRes = await handler(clearReq);
    assert.equal(clearRes.status, 200);

    const badMethodReq = new Request('https://aaksha.netlify.app/api/coach/analyze', {
      method: 'DELETE',
    });
    const badMethodRes = await handler(badMethodReq);
    assert.equal(badMethodRes.status, 405);
  });
});
