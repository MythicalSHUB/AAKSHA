import { handleCoachApiRequest } from '../../server/coachHandlers.ts';

const MAX_BODY_BYTES = 5_500_000;

function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();

  let parsedBody: unknown = {};
  if (method !== 'GET' && method !== 'HEAD') {
    const contentLengthHeader = req.headers.get('content-length');
    if (contentLengthHeader) {
      const declaredBytes = Number(contentLengthHeader);
      if (Number.isFinite(declaredBytes) && declaredBytes > MAX_BODY_BYTES) {
        return jsonResponse(413, {
          error: 'Uploaded photo payload is too large. Please try a smaller photo.',
        });
      }
    }

    const rawText = await req.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_BODY_BYTES) {
      return jsonResponse(413, {
        error: 'Uploaded photo payload is too large. Please try a smaller photo.',
      });
    }

    if (rawText.trim().length > 0) {
      try {
        parsedBody = JSON.parse(rawText);
      } catch {
        return jsonResponse(400, { error: 'Invalid JSON request body.' });
      }
    }
  }

  try {
    const result = await handleCoachApiRequest(method, url.pathname, parsedBody);
    return jsonResponse(result.status, result.body);
  } catch {
    return jsonResponse(500, { error: 'Unexpected coaching server error. Please retry.' });
  }
}

export const config = {
  path: '/api/*',
};
