import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  Check,
  Columns2,
  MoveHorizontal,
  RefreshCw,
} from 'lucide-react';
import { comparePhotos } from '../lib/gemini';
import type { CompareAnalysisResult, SessionPhoto, UserPreferences } from '../types';

interface CompareScreenProps {
  photos: SessionPhoto[];
  preferences: UserPreferences;
  onGoToStudio: () => void;
}

export const CompareScreen: React.FC<CompareScreenProps> = ({
  photos,
  preferences,
  onGoToStudio,
}) => {
  const [beforeId, setBeforeId] = useState<string>(() =>
    photos.length >= 2 ? photos[photos.length - 2].id : ''
  );
  const [afterId, setAfterId] = useState<string>(() =>
    photos.length >= 2 ? photos[photos.length - 1].id : ''
  );
  const [splitPct, setSplitPct] = useState<number>(50);
  const [result, setResult] = useState<CompareAnalysisResult | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const sliderBoxRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<boolean>(false);

  // Sync defaults when new photos arrive in the session
  useEffect(() => {
    if (photos.length >= 2) {
      const hasBefore = photos.some((p) => p.id === beforeId);
      const hasAfter = photos.some((p) => p.id === afterId);
      if (!hasBefore || !hasAfter || beforeId === afterId) {
        setBeforeId(photos[photos.length - 2].id);
        setAfterId(photos[photos.length - 1].id);
      }
    }
  }, [afterId, beforeId, photos]);

  const beforePhoto = photos.find((p) => p.id === beforeId) || null;
  const afterPhoto = photos.find((p) => p.id === afterId) || null;

  const runCompare = async () => {
    if (!beforePhoto || !afterPhoto) return;
    setLoading(true);
    setError('');
    try {
      const comparison = await comparePhotos(beforePhoto.dataUrl, afterPhoto.dataUrl, preferences);
      setResult(comparison);
    } catch (err: any) {
      setError(err?.message || 'Could not compare these two frames.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!beforePhoto || !afterPhoto) return;
    setResult(null);
    runCompare();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beforePhoto?.id, afterPhoto?.id]);

  const updateSplitFromClientX = (clientX: number) => {
    const box = sliderBoxRef.current;
    if (!box) return;
    const rect = box.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  if (photos.length < 2 || !beforePhoto || !afterPhoto) {
    return (
      <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-8 text-center">
          <Columns2 className="mx-auto h-8 w-8 text-[#23272B]" aria-hidden="true" />
          <h1 className="font-display mt-3 text-2xl font-bold text-[#23272B]">
            Compare original and retake side by side
          </h1>
          <p className="mx-auto mt-2 max-w-[52ch] text-sm text-[#505A63]">
            Capture or upload at least two photos in this session — for example, an original shot and a retake after applying AAKSHA&apos;s tips — to inspect what improved.
          </p>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#BE1F26]"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span>Open Studio to shoot</span>
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] px-4 py-6 sm:px-6 lg:py-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[#23272B]">
              Before & after comparison
            </h1>
            <p className="mt-1 text-sm text-[#505A63]">
              Drag the divider across the frame to check changes in light, framing, and horizon level.
            </p>
          </div>

          {photos.length > 2 && (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5 text-[#505A63]">
                <span>Original</span>
                <select
                  value={beforeId}
                  onChange={(e) => setBeforeId(e.target.value)}
                  className="min-h-[40px] rounded border border-[#8E98A1]/60 bg-[#F5F8FA] px-2.5 text-sm font-medium text-[#23272B]"
                >
                  {photos.map((p, idx) => (
                    <option key={p.id} value={p.id}>
                      Frame 0{idx + 1} — {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-1.5 text-[#505A63]">
                <span>Retake</span>
                <select
                  value={afterId}
                  onChange={(e) => setAfterId(e.target.value)}
                  className="min-h-[40px] rounded border border-[#8E98A1]/60 bg-[#F5F8FA] px-2.5 text-sm font-medium text-[#23272B]"
                >
                  {photos.map((p, idx) => (
                    <option key={p.id} value={p.id}>
                      Frame 0{idx + 1} — {p.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-12">
          {/* Interactive Before / After Slider */}
          <div className="lg:col-span-7">
            <div
              ref={sliderBoxRef}
              onPointerDown={(e) => {
                draggingRef.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateSplitFromClientX(e.clientX);
              }}
              onPointerMove={(e) => {
                if (draggingRef.current) updateSplitFromClientX(e.clientX);
              }}
              onPointerUp={() => {
                draggingRef.current = false;
              }}
              onPointerCancel={() => {
                draggingRef.current = false;
              }}
              className="relative aspect-[4/3] w-full cursor-ew-resize select-none overflow-hidden rounded-sm border border-[#8E98A1]/50 bg-[#1C2126] touch-none"
            >
              {/* After (Retake) full layer */}
              <img
                src={afterPhoto.dataUrl}
                alt={`Retake: ${afterPhoto.label}`}
                referrerPolicy="no-referrer"
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain"
              />

              {/* Before (Original) clipped layer */}
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
              >
                <img
                  src={beforePhoto.dataUrl}
                  alt={`Original: ${beforePhoto.label}`}
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="h-full w-full object-contain"
                />
              </div>

              {/* Divider bar & handle */}
              <div
                style={{ left: `${splitPct}%` }}
                className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[#D7262E]"
              >
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label="Before and after comparison divider"
                  aria-valuemin={4}
                  aria-valuemax={96}
                  aria-valuenow={Math.round(splitPct)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowLeft') setSplitPct((p) => Math.max(4, p - 4));
                    if (e.key === 'ArrowRight') setSplitPct((p) => Math.min(96, p + 4));
                  }}
                  className="pointer-events-auto absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#D7262E] bg-[#F5F8FA] text-[#23272B] shadow-md"
                >
                  <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              {/* Clean corner labels */}
              <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#1C2126]/80 px-2.5 py-1 text-xs font-semibold text-white">
                Original
              </span>
              <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#1C2126]/80 px-2.5 py-1 text-xs font-semibold text-white">
                Retake
              </span>
            </div>
          </div>

          {/* Gemini Comparison Readout */}
          <div className="space-y-4 lg:col-span-5">
            {loading && (
              <div className="rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-6">
                <p className="font-display text-base font-semibold text-[#23272B]">
                  Comparing both frames…
                </p>
                <p className="mt-1.5 text-sm text-[#505A63]">
                  Checking changes in light direction, framing balance, horizon tilt, and camera height.
                </p>
              </div>
            )}

            {!loading && error && (
              <div className="rounded-sm border border-[#D7262E]/50 bg-[#F5F8FA] p-6">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#D7262E]" aria-hidden="true" />
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#23272B]">
                      Comparison failed
                    </h2>
                    <p className="mt-1 text-sm text-[#505A63]">{error}</p>
                    <button
                      type="button"
                      onClick={runCompare}
                      className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-[#D7262E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#BE1F26]"
                    >
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>Retry comparison</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {!loading && result && (
              <div className="space-y-4 rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] p-6">
                <div className="flex items-baseline justify-between border-b border-[#8E98A1]/30 pb-4">
                  <span className="text-xs font-medium text-[#505A63]">Technique progression</span>
                  <div className="font-display text-xl font-bold tabular-nums text-[#23272B]">
                    <span>{result.beforeScore}/10</span>
                    <span className="mx-2 text-sm font-normal text-[#505A63]">to</span>
                    <span className="text-[#D7262E]">{result.afterScore}/10</span>
                  </div>
                </div>

                <p className="text-sm leading-relaxed text-[#23272B]">{result.summary}</p>

                <div>
                  <h2 className="font-display text-sm font-semibold text-[#23272B]">
                    What improved
                  </h2>
                  <ul className="mt-2 space-y-2 text-sm text-[#23272B]">
                    {result.improvements.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#23272B]" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border-t border-[#8E98A1]/30 pt-4">
                  <h2 className="font-display text-sm font-semibold text-[#D7262E]">
                    One next thing to try
                  </h2>
                  <p className="mt-1 text-sm leading-relaxed text-[#23272B]">{result.nextTry}</p>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onGoToStudio}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[#23272B] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1C2126]"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Shoot another retake</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};

export default CompareScreen;
