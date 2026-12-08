import React, { useState } from 'react';
import { Camera, Images, SlidersHorizontal } from 'lucide-react';
import SplitText from '../components/reactbits/SplitText';
import Noise from '../components/reactbits/Noise';
import HeroApertureStage from '../components/HeroApertureStage';
import { SAMPLE_PHOTOS, type SamplePhotoAsset } from '../lib/samples';

interface LandingScreenProps {
  setupCompleted: boolean;
  onOpenCamera: () => void;
  onSelectSample: (sample: SamplePhotoAsset) => void;
  onOpenSetup: () => void;
}

export const LandingScreen: React.FC<LandingScreenProps> = ({
  setupCompleted,
  onOpenCamera,
  onSelectSample,
  onOpenSetup,
}) => {
  const [showSampleTray, setShowSampleTray] = useState(false);

  return (
    <main className="relative min-h-[calc(100vh-3.5rem)] bg-[#E9EEF2] text-[#23272B]">
      {/* Subtle film-grain overlay on landing screen only */}
      <Noise patternAlpha={11} patternRefreshInterval={5} />

      <div className="relative z-20 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-16">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left column: Hero 3D Aperture Lens revealing marked contact photo */}
          <div className="lg:col-span-6">
            <HeroApertureStage />
          </div>

          {/* Right column: Disciplined typography and two clear actions */}
          <div className="space-y-6 lg:col-span-6">
            <SplitText
              tag="h1"
              text="A personal photography coach on your light table"
              splitType="words"
              delay={45}
              duration={0.55}
              className="font-display text-[clamp(2.1rem,4.1vw,3.4rem)] font-bold leading-[1.08] tracking-tight text-[#23272B]"
            />

            <p className="max-w-[54ch] text-base leading-relaxed text-[#505A63] sm:text-lg">
              Frame a shot or drop in a photo. AAKSHA draws red grease-pencil marks directly on the image to guide your light, framing, camera angle, and pose.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={onOpenCamera}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md bg-[#D7262E] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#BE1F26]"
              >
                <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Open camera</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSampleTray((prev) => !prev)}
                aria-expanded={showSampleTray}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-md border border-[#23272B] bg-[#F5F8FA] px-5 py-3 text-sm font-semibold text-[#23272B] transition-colors hover:bg-[#DCE3E9]"
              >
                <Images className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Try with a sample photo</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 text-sm text-[#505A63]">
              <span>Photos stay in browser memory</span>
              <span aria-hidden="true">·</span>
              <span>English, Hindi, and Marathi</span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={onOpenSetup}
                className="inline-flex min-h-[44px] items-center gap-1.5 font-medium text-[#23272B] underline decoration-[#8E98A1] underline-offset-4 transition-colors hover:decoration-[#D7262E]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{setupCompleted ? 'Adjust coaching preferences' : 'Personalize coaching setup'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Contact-sheet tray of 3 sample shots when user clicks "Try with a sample photo" */}
        {showSampleTray && (
          <section
            aria-label="Sample photos for instant analysis"
            className="mt-10 border-t border-[#8E98A1]/40 pt-8"
          >
            <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-[#23272B]">
                Pick a sample contact frame to analyze
              </h2>
              <p className="text-sm text-[#505A63]">
                No camera needed — each frame tests a distinct coaching scenario.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-3">
              {SAMPLE_PHOTOS.map((sample, index) => (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onSelectSample(sample)}
                  className="group flex flex-col overflow-hidden rounded-sm border border-[#8E98A1]/45 bg-[#F5F8FA] text-left transition-colors hover:border-[#23272B]"
                >
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1C2126]">
                    <img
                      src={sample.url}
                      alt={sample.alt}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[#505A63] tabular-nums">
                        <span>Frame 0{index + 1}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sample.mode}</span>
                      </div>
                      <h3 className="font-display mt-1 text-base font-semibold text-[#23272B]">
                        {sample.title}
                      </h3>
                      <p className="mt-1 text-sm text-[#505A63]">{sample.subtitle}</p>
                    </div>
                    <span className="mt-4 inline-block text-sm font-semibold text-[#D7262E]">
                      Analyze photo
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};

export default LandingScreen;
