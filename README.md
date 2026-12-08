# AAKSHA — AI-Powered Personal Photography Coach

AAKSHA transforms any phone or desktop camera into an interactive photography-learning studio powered by **Google Gemini** multimodal vision and real-time on-device optical metering.

Built for **PS 1 (PROMPTWARS × HACKAEGIS)**, AAKSHA goes far beyond a basic chatbot: it marks photographs like a professional photo editor on a contact sheet, guides live camera capture with real-time meters and spoken cues, compares retakes side-by-side, and generates personalized hands-on drills.

---

## Problem Statement Alignment

| Requirement | AAKSHA Implementation |
| --- | --- |
| **AI Photography Guidance** | Structured Gemini multimodal vision analysis (`/api/coach/analyze`) + grounded follow-up Q&A (`/api/coach/followup`) + custom practice drills (`/api/coach/practice`). |
| **Composition & Framing** | Normalized subject bounding box, suggested placement point, rule-of-thirds/golden-ratio/square framing overlays, horizon tilt degree measurement, crop recommendation, and interactive red grease-pencil markup (`GreasePencilOverlay`). |
| **Real-Time Assistance** | Live camera viewfinder (`StudioScreen`) with zero-network on-device luminance histogram, exposure state, backlight detector, and Laplacian sharpness meter (`src/lib/imageAnalysis.ts`), paired with throttled live Gemini viewfinder coaching (`/api/coach/live-tip`) and optional spoken cues (`speechSynthesis`). |
| **Pose Recommendations** | Context-aware natural pose suggestions (`pose.applicable`, multi-step actionable instructions) triggered only when people are in frame. |
| **Lighting Analysis** | Detects lighting condition, direction, quality, directional light-source arrow (`lightArrow`), and concrete physical repositioning fixes. |
| **Personalized Suggestions** | 4-step calibration (`SetupScreen`) adapting vocabulary, style, and coaching across **7 shooting modes** (`Portrait`, `Group`, `Selfie`, `Food`, `Product`, `Travel/Landscape`, `Street`), **3 skill levels** (`Beginner`, `Hobbyist`, `Enthusiast`), **4 styles** (`Natural`, `Bright & airy`, `Moody`, `Candid`), and **3 languages** (`English`, `Hindi`, `Marathi`). |
| **Practical Improvement Examples** | Interactive 5-step *"Watch a shot get fixed"* walkthrough on the landing page, built-in sample frames in Studio, and AI Before/After retake comparison (`/api/coach/compare`) with technique scoring. |
| **Privacy & Ethical AI** | Explicit pre-camera consent gate; zero database photo storage (photos stay in ephemeral browser memory and wipe on reload or *Clear session*); microphone never requested (`audio: false` + `Permissions-Policy: microphone=()`); strict prompt guardrails prohibiting attractiveness scoring, appearance/skin/body judgments, or person identification. |

---

## Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Motion, GSAP + Lenis, React Three Fiber (3D aperture lens hero), WebGL2 shaders, route-level `React.lazy` code splitting, and Vite vendor chunk splitting.
- **On-Device Computer Vision**: `src/lib/imageAnalysis.ts` calculates 24-bin luminance histograms, center-vs-surround backlight deltas, and 4-neighbor Laplacian variance sharpness locally every ~500 ms with zero network overhead.
- **Shared Serverless & Node API**: `server/coachHandlers.ts` powers both:
  - Local / Node Express server (`server.ts`)
  - **Netlify Functions v2** serverless endpoint (`netlify/functions/api.ts` mapped to `/api/*`)
- **Resilient Gemini Prompting**: Multi-model failover & RPM rotation (`gemini-3.1-flash-lite` + `gemini-4-hydrogen`), strict JSON `responseSchema`, SHA-1 request deduplication, ephemeral cache, and automatic live-tip yielding during full analyses.

---

## Security, Privacy & Accessibility

- **Server-Side API Key Isolation**: `GEMINI_API_KEY` is read strictly from `process.env` inside Node/Netlify Functions and never exposed to client bundles or error messages.
- **Hardened HTTP Headers**: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`, `Cache-Control: no-store` on API responses, and `Permissions-Policy: camera=(self), microphone=(), geolocation=()`.
- **Input Validation, Full-Image Hashing & Non-Spoofable Rate Limiting**: Strict image MIME allowlist (`JPEG`, `PNG`, `WebP`, `HEIC`, `HEIF`), base64 checks, full-payload SHA-256 deduplication keys (with 5-minute volatile TTL and epoch invalidation on *Clear session*), payload byte caps (`5.5 MB` Netlify / `12 MB` Express), and per-IP sliding-window rate limiting that ignores client-spoofed `X-Forwarded-For` headers unless `TRUST_PROXY=1` is explicitly enabled.
- **WCAG AA Accessibility**: Skip-to-main-content link, semantic landmarks (`header`, `nav`, `main`), keyboard Tab/Shift+Tab focus-trapped modal with Escape close & focus restoration, `aria-live="polite"` route/status announcements, WCAG AA contrast ratios (`>= 4.5:1`), `44px+` touch targets, and full `prefers-reduced-motion` support.

---

## Getting Started

```bash
# Install dependencies
npm install

# Configure environment variables (copy .env.example to .env and set GEMINI_API_KEY)
cp .env.example .env

# Run local development server (port 3000)
npm run dev

# Run automated test suite
npm test

# Type-check & build for production
npm run lint
npm run build
```

## Deploying on Netlify

1. Connect your repository to Netlify (settings are auto-detected from `netlify.toml`: Node 22, `npm run build`, publish `dist/`, esbuild functions in `netlify/functions/`).
2. Add `GEMINI_API_KEY` in **Project configuration → Environment variables** with **Contains secret values** checked.
3. Deploy — all `/api/*` coaching endpoints run automatically via Netlify Functions v2.
