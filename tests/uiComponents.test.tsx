import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PrivacyModal } from '../src/components/PrivacyModal.tsx';
import { TopBar } from '../src/components/TopBar.tsx';
import { MobileBottomNav } from '../src/components/MobileBottomNav.tsx';
import { ErrorBoundary } from '../src/components/ErrorBoundary.tsx';
import { ApertureLens2DSvg } from '../src/components/ApertureLens2DSvg.tsx';
import {
  DesktopShotFixContent,
  FIX_STAGES,
  MobileShotFixSection,
} from '../src/components/landing/ShotFixStage.tsx';
import { SetupScreen } from '../src/screens/SetupScreen.tsx';
import { DEFAULT_PREFERENCES } from '../src/types.ts';

describe('UI Component Rendering & Accessibility Contracts', () => {
  it('renders PrivacyModal with dialog semantics, accurate volatile cache disclosure, and ethical AI guardrails', () => {
    const html = renderToStaticMarkup(
      React.createElement(PrivacyModal, {
        open: true,
        onClose: () => {},
        onClearSession: () => {},
        photoCount: 2,
        cameraActive: false,
        liveCoachActive: true,
      })
    );

    assert.match(html, /role="dialog"/);
    assert.match(html, /aria-modal="true"/);
    assert.match(html, /aria-labelledby="privacy-modal-title"/);
    assert.match(html, /volatile server memory/i);
    assert.match(html, /SHA-256 hash/i);
    assert.match(html, /Microphone blocked/i);
    assert.match(html, /Clear session/i);
    assert.match(html, /2 photos in memory/i);
  });

  it('omits PrivacyModal markup completely when closed', () => {
    const html = renderToStaticMarkup(
      React.createElement(PrivacyModal, {
        open: false,
        onClose: () => {},
        onClearSession: () => {},
        photoCount: 0,
        cameraActive: false,
        liveCoachActive: false,
      })
    );
    assert.equal(html, '');
  });

  it('renders TopBar and MobileBottomNav with accessible landmarks and controls', () => {
    const topHtml = renderToStaticMarkup(
      React.createElement(TopBar, {
        currentScreen: 'studio',
        onNavigate: () => {},
        onOpenPrivacy: () => {},
        darkSurface: true,
        hasAnalysis: true,
        canCompare: false,
      })
    );
    assert.match(topHtml, /<header/);
    assert.match(topHtml, /AAKSHA/);
    assert.match(topHtml, /Open privacy and session controls/);

    const mobileNavHtml = renderToStaticMarkup(
      React.createElement(MobileBottomNav, {
        currentScreen: 'studio',
        onNavigate: () => {},
      })
    );
    assert.match(mobileNavHtml, /<nav/);
    assert.match(mobileNavHtml, /aria-current="page"/);
    assert.match(mobileNavHtml, /Studio/);
    assert.match(mobileNavHtml, /Compare/);
  });

  it('renders ErrorBoundary children cleanly without fallback', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        ErrorBoundary,
        null,
        React.createElement('main', null, 'AAKSHA Studio Ready')
      )
    );
    assert.match(html, /AAKSHA Studio Ready/);
    assert.doesNotMatch(html, /Something went wrong/);
  });

  it('renders MobileShotFixSection and DesktopShotFixContent with full unclipped coaching notes and step tabs', () => {
    const commonProps = {
      activeStageIndex: 1,
      compareSlider: 50,
      onChangeCompareSlider: () => {},
      onSelectStage: () => {},
      onOpenCamera: () => {},
      lightStroke: 0,
      frameStroke: 1,
      horizonStroke: 0,
      cameraStroke: 0,
      transformT: 0,
      marksFade: 1,
      showInteractiveCompare: false,
    };

    const mobileHtml = renderToStaticMarkup(React.createElement(MobileShotFixSection, commonProps));
    assert.match(mobileHtml, /Watch a shot get fixed/);
    assert.match(mobileHtml, /role="tablist"/);
    assert.match(mobileHtml, /move her to the right third/);
    assert.match(mobileHtml, /object-top/);
    assert.equal(FIX_STAGES.length, 5);

    const desktopCompareHtml = renderToStaticMarkup(
      React.createElement(DesktopShotFixContent, {
        ...commonProps,
        activeStageIndex: 4,
        marksFade: 0,
        showInteractiveCompare: true,
      })
    );
    assert.match(desktopCompareHtml, /Before · Backlit/);
    assert.match(desktopCompareHtml, /After · Side-lit/);
    assert.match(desktopCompareHtml, /Compare before and after portrait/);
  });

  it('renders ApertureLens2DSvg and SetupScreen calibration stepper with privacy consent step', () => {
    const lensHtml = renderToStaticMarkup(
      React.createElement(ApertureLens2DSvg, { progress: 0.5, reducedMotion: true })
    );
    assert.match(lensHtml, /<svg/);

    const setupHtml = renderToStaticMarkup(
      React.createElement(SetupScreen, {
        preferences: DEFAULT_PREFERENCES,
        onChangePreferences: () => {},
        onComplete: () => {},
      })
    );
    assert.match(setupHtml, /Set up your coaching session/);
    assert.match(setupHtml, /Camera privacy &amp; consent/);
    for (const stepTitle of ['Privacy', 'Subject', 'Skill', 'Style']) {
      assert.ok(setupHtml.includes(stepTitle), `SetupScreen should display step ${stepTitle}`);
    }
    assert.match(setupHtml, /Portrait/);
    assert.match(setupHtml, /Beginner/);
    assert.match(setupHtml, /Natural/);
  });
});
