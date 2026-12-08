import 'dotenv/config';
import express, { Express, NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { handleCoachApiRequest } from './server/coachHandlers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Resolves the client IP safely for rate limiting.
 * Express only honors X-Forwarded-For when TRUST_PROXY=1 is explicitly enabled by the hosting
 * proxy; otherwise raw client-supplied X-Forwarded-For headers are ignored and cannot spoof IP.
 */
export function resolveClientIp(req: Request): string {
  return req.ip || req.socket?.remoteAddress || 'local';
}

export function createApiApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
  app.use(express.json({ limit: '12mb' }));

  // Baseline security headers on every response (preserving iframe preview & same-origin camera)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()');
    next();
  });

  // Handle malformed JSON or oversized request payloads cleanly
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Uploaded photo payload is too large. Please try a smaller photo.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.all('/api/*', async (req: Request, res: Response) => {
    try {
      const clientIp = resolveClientIp(req);
      const result = await handleCoachApiRequest(req.method, req.path, req.body, clientIp);
      res.setHeader('Cache-Control', 'no-store');
      if (result.headers) {
        for (const [key, value] of Object.entries(result.headers)) {
          res.setHeader(key, value);
        }
      }
      res.status(result.status).json(result.body);
    } catch {
      res.setHeader('Cache-Control', 'no-store');
      res.status(500).json({ error: 'Unexpected coaching server error. Please retry.' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();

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

const isEntryPoint =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isEntryPoint) {
  startServer().catch((err) => {
    console.error('Failed to start AAKSHA server:', err);
    process.exit(1);
  });
}
