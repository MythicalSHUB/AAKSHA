import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_PREFERENCES } from '../src/types.ts';
import {
  FIXED_PORTRAIT_URL,
  HERO_SAMPLE_URL,
  MODE_GALLERY_IMAGES,
  SAMPLE_PHOTOS,
} from '../src/lib/samples.ts';

describe('Privacy Defaults, Accessibility Metadata & Sample Assets', () => {
  it('enforces explicit opt-in privacy defaults before requesting camera or voice', () => {
    assert.equal(DEFAULT_PREFERENCES.consentGiven, false);
    assert.equal(DEFAULT_PREFERENCES.voiceTipsEnabled, false);
    assert.equal(DEFAULT_PREFERENCES.setupCompleted, false);
    assert.equal(DEFAULT_PREFERENCES.skillLevel, 'Beginner');
    assert.equal(DEFAULT_PREFERENCES.language, 'English');
  });

  it('ships complete accessible sample photos with descriptive alt text and valid local assets', () => {
    assert.ok(SAMPLE_PHOTOS.length >= 3);
    for (const sample of SAMPLE_PHOTOS) {
      assert.ok(sample.title.trim().length > 0);
      assert.ok(sample.alt.trim().length >= 20, `Sample ${sample.id} should have descriptive alt text`);
      const diskPath = path.resolve(process.cwd(), sample.url.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing sample asset on disk: ${sample.url}`);
    }
  });

  it('maps every shooting mode and hero showcase to existing bundled assets', () => {
    const allPaths = [HERO_SAMPLE_URL, FIXED_PORTRAIT_URL, ...Object.values(MODE_GALLERY_IMAGES)];
    for (const assetUrl of allPaths) {
      const diskPath = path.resolve(process.cwd(), assetUrl.replace(/^\//, ''));
      assert.equal(fs.existsSync(diskPath), true, `Missing gallery asset on disk: ${assetUrl}`);
    }
  });
});
