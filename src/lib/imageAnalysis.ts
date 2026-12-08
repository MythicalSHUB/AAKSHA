import type { LiveMeters } from '../types';

const SAMPLE_W = 160;
const SAMPLE_H = 120;
const BINS = 24;

let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;

function ensureScratchCanvas() {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = SAMPLE_W;
    scratchCanvas.height = SAMPLE_H;
    scratchCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  return { canvas: scratchCanvas, ctx: scratchCtx };
}

/**
 * Pure on-device computer vision computation for exposure histogram, backlight detection,
 * and 4-neighbor Laplacian sharpness from any RGBA pixel buffer.
 */
export function computeMetersFromRgba(
  data: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number
): LiveMeters {
  const pixelCount = Math.max(1, width * height);
  const luma = new Float32Array(pixelCount);
  const rawBins = new Float32Array(BINS);

  let sumAll = 0;
  let sumCenter = 0;
  let countCenter = 0;
  let sumOuter = 0;
  let countOuter = 0;

  const cxMin = Math.floor(width * 0.3);
  const cxMax = Math.floor(width * 0.7);
  const cyMin = Math.floor(height * 0.28);
  const cyMax = Math.floor(height * 0.74);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const offset = i * 4;
      const yVal = 0.2126 * data[offset] + 0.7152 * data[offset + 1] + 0.0722 * data[offset + 2];
      luma[i] = yVal;
      sumAll += yVal;

      const binIdx = Math.min(BINS - 1, Math.floor((yVal / 256) * BINS));
      rawBins[binIdx] += 1;

      if (x >= cxMin && x <= cxMax && y >= cyMin && y <= cyMax) {
        sumCenter += yVal;
        countCenter++;
      } else {
        sumOuter += yVal;
        countOuter++;
      }
    }
  }

  const meanLuminance = sumAll / pixelCount;
  const centerMean = countCenter > 0 ? sumCenter / countCenter : meanLuminance;
  const outerMean = countOuter > 0 ? sumOuter / countOuter : meanLuminance;

  let maxBin = 1;
  for (let b = 0; b < BINS; b++) {
    if (rawBins[b] > maxBin) maxBin = rawBins[b];
  }
  const histogram = Array.from(rawBins, (v) => Number((v / maxBin).toFixed(3)));

  let exposureState: LiveMeters['exposureState'] = 'balanced';
  if (meanLuminance < 68) {
    exposureState = 'too-dark';
  } else if (meanLuminance > 194) {
    exposureState = 'too-bright';
  }

  // Backlight warning when surrounding frame is markedly brighter than the subject center
  const backlightWarning = outerMean - centerMean > 42 && outerMean > 138 && centerMean < 125;

  // Simple 4-neighbor Laplacian variance across center + mid frame for blur/shake estimation
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      const idx = y * width + x;
      const lap =
        4 * luma[idx] -
        luma[idx - 1] -
        luma[idx + 1] -
        luma[idx - width] -
        luma[idx + width];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount++;
    }
  }
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const lapVariance = lapCount > 0 ? lapSqSum / lapCount - lapMean * lapMean : 0;
  const sharpnessScore = Math.max(0, Math.min(100, Math.round(Math.sqrt(Math.max(0, lapVariance)) * 3.1)));
  const blurWarning = sharpnessScore < 22 && meanLuminance > 30;

  return {
    exposureState,
    meanLuminance: Math.round(meanLuminance),
    histogram,
    backlightWarning,
    blurWarning,
    sharpnessScore,
  };
}

/**
 * Computes on-device exposure histogram, backlight detection, and Laplacian sharpness
 * from a live HTMLVideoElement every ~500ms with zero network requests.
 */
export function computeLiveMetersFromVideo(video: HTMLVideoElement): LiveMeters | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const { ctx } = ensureScratchCanvas();
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, SAMPLE_W, SAMPLE_H);
  const imgData = ctx.getImageData(0, 0, SAMPLE_W, SAMPLE_H);
  return computeMetersFromRgba(imgData.data, SAMPLE_W, SAMPLE_H);
}

/**
 * Captures a JPEG data URL from the live video element, scaled down to maxDimension
 * (512px for live coach, 1400px for full shutter capture).
 */
export function captureVideoFrame(
  video: HTMLVideoElement,
  maxDimension: number,
  quality = 0.85,
  mirror = false
): string | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  if (mirror) {
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', quality);
}
