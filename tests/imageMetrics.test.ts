import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeMetersFromRgba } from '../src/lib/imageAnalysis.ts';

function makeSolidFrame(width: number, height: number, r: number, g: number, b: number): Uint8ClampedArray {
  const buf = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const o = i * 4;
    buf[o] = r;
    buf[o + 1] = g;
    buf[o + 2] = b;
    buf[o + 3] = 255;
  }
  return buf;
}

describe('On-Device Live Viewfinder Computer Vision Meters', () => {
  const W = 80;
  const H = 60;

  it('detects underexposed dark frames accurately', () => {
    const dark = makeSolidFrame(W, H, 20, 20, 20);
    const meters = computeMetersFromRgba(dark, W, H);
    assert.equal(meters.exposureState, 'too-dark');
    assert.ok(meters.meanLuminance < 30);
    assert.equal(meters.histogram.length, 24);
  });

  it('detects overexposed bright frames accurately', () => {
    const bright = makeSolidFrame(W, H, 240, 240, 240);
    const meters = computeMetersFromRgba(bright, W, H);
    assert.equal(meters.exposureState, 'too-bright');
    assert.ok(meters.meanLuminance > 220);
  });

  it('detects backlit scenes where outer background is much brighter than subject center', () => {
    const frame = makeSolidFrame(W, H, 225, 225, 225);
    const cxMin = Math.floor(W * 0.3);
    const cxMax = Math.floor(W * 0.7);
    const cyMin = Math.floor(H * 0.28);
    const cyMax = Math.floor(H * 0.74);

    for (let y = cyMin; y <= cyMax; y++) {
      for (let x = cxMin; x <= cxMax; x++) {
        const o = (y * W + x) * 4;
        frame[o] = 55;
        frame[o + 1] = 55;
        frame[o + 2] = 55;
      }
    }

    const meters = computeMetersFromRgba(frame, W, H);
    assert.equal(meters.backlightWarning, true);
  });

  it('distinguishes flat blurry frames from crisp high-contrast edges via Laplacian variance', () => {
    const flatMid = makeSolidFrame(W, H, 128, 128, 128);
    const flatMeters = computeMetersFromRgba(flatMid, W, H);
    assert.equal(flatMeters.exposureState, 'balanced');
    assert.equal(flatMeters.sharpnessScore, 0);
    assert.equal(flatMeters.blurWarning, true);

    const sharp = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const val = (Math.floor(x / 3) + Math.floor(y / 3)) % 2 === 0 ? 220 : 40;
        const o = (y * W + x) * 4;
        sharp[o] = val;
        sharp[o + 1] = val;
        sharp[o + 2] = val;
        sharp[o + 3] = 255;
      }
    }
    const sharpMeters = computeMetersFromRgba(sharp, W, H);
    assert.ok(sharpMeters.sharpnessScore > 60, `Expected crisp sharpnessScore > 60, got ${sharpMeters.sharpnessScore}`);
    assert.equal(sharpMeters.blurWarning, false);
  });
});
