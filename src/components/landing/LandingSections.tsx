import React, { useMemo, useState } from 'react';
import { Camera, Image as ImageIcon, ShieldCheck } from 'lucide-react';
import { MODE_GALLERY_IMAGES, SAMPLE_PHOTOS, type SamplePhotoAsset } from '../../lib/samples';
import type { ShootingMode } from '../../types';
import { StarBorder } from '../reactbits/StarBorder';
import { ScrollFloat } from '../reactbits/ScrollFloat';
import { ScrollReveal } from '../reactbits/ScrollReveal';
import { ScrollVelocity } from '../reactbits/ScrollVelocity';
import { ScrollStack, ScrollStackItem } from '../reactbits/ScrollStack';
import { FlexCarousel, type FlexCarouselItem } from '../reactbits/FlexCarousel';
import { TiltedCard, TiltedCardLayer } from '../reactbits/TiltedCard';
import { Magnet } from '../reactbits/Magnet';
import { ClickSpark } from '../reactbits/ClickSpark';
import {
  LightMeterDemo,
  LiveCoachDemo,
  PoseIdeasDemo,
  PracticeCardDemo,
  RetakeCompareDemo,
} from '../LandingDemos';

export const GALLERY_MODES: { mode: ShootingMode; label: string; subtitle: string }[] = [
  { mode: 'Portrait', label: 'Portrait', subtitle: 'Window light & natural poses' },
  { mode: 'Group', label: 'Group', subtitle: 'Staggered heights & eye lines' },
  { mode: 'Selfie', label: 'Selfie', subtitle: 'Lens angle & soft catchlights' },
  { mode: 'Food', label: 'Food', subtitle: 'Side light & clutter checks' },
  { mode: 'Product', label: 'Product', subtitle: 'Clean edges & specular control' },
  { mode: 'Travel/Landscape', label: 'Travel', subtitle: 'Horizons & foreground depth' },
  { mode: 'Street', label: 'Street', subtitle: 'Leading lines & candid timing' },
];

interface LandingSectionsProps {
  isCompact: boolean;
  modesSectionRef: React.RefObject<HTMLElement | null>;
  modesScrollRef: React.RefObject<number>;
  loadingSampleId: string | null;
  onOpenCamera: () => void;
  onOpenPractice: () => void;
  onSelectModeForSetup: (mode: ShootingMode) => void;
  onLaunchSample: (sample: SamplePhotoAsset) => void;
}

export const LandingSections: React.FC<LandingSectionsProps> = ({
  isCompact,
  modesSectionRef,
  modesScrollRef,
  loadingSampleId,
  onOpenCamera,
  onOpenPractice,
  onSelectModeForSetup,
  onLaunchSample,
}) => {
  const [activeModeIndex, setActiveModeIndex] = useState(0);
  const [samplesOpen, setSamplesOpen] = useState(false);

  const flexCarouselItems = useMemo<FlexCarouselItem[]>(
    () =>
      GALLERY_MODES.map((m) => ({
        id: m.mode,
        src: MODE_GALLERY_IMAGES[m.mode],
        alt: `${m.label} photography coaching mode`,
        title: m.label,
        subtitle: m.subtitle,
      })),
    []
  );

  const featureCards = useMemo(
    () => [
      {
        tag: '01 · Live coach',
        title: 'Real-time cues inside the viewfinder',
        description:
          'Point your camera and get one plain-language adjustment every few seconds — lighting direction, chin height, or horizon tilt — before you press the shutter.',
        bg: 'bg-[#14181D]',
        demo: <LiveCoachDemo />,
      },
      {
        tag: '02 · Light meter',
        title: 'Read shadows before they clip',
        description:
          'See immediately when a bright doorway crushes facial detail, and watch the tonal curve balance as you turn toward soft side light.',
        bg: 'bg-[#161B21]',
        demo: <LightMeterDemo />,
      },
      {
        tag: '03 · Pose ideas',
        title: 'Natural direction anyone can follow',
        description:
          'Skip stiff “say cheese” portraits. Get three concrete shoulder, hand, and stance adjustments tailored to the room you are standing in.',
        bg: 'bg-[#181D24]',
        demo: <PoseIdeasDemo />,
      },
      {
        tag: '04 · Retake and compare',
        title: 'See exactly what improved',
        description:
          'Pin your top coaching notes to the studio viewfinder, take the next frame, and wipe side by side to verify your light and framing fix.',
        bg: 'bg-[#1A2027]',
        demo: <RetakeCompareDemo />,
      },
      {
        tag: '05 · Practice',
        title: 'Five-minute drills from your own shots',
        description:
          'Turn recurring habits — tilted horizons, cluttered edges, flat light — into focused exercises you can finish before your coffee cools.',
        bg: 'bg-[#1C222A]',
        demo: <PracticeCardDemo onTryPractice={onOpenPractice} />,
      },
    ],
    [onOpenPractice]
  );

  const activeGalleryMode = GALLERY_MODES[activeModeIndex] || GALLERY_MODES[0];

  return (
    <>
      {/* SECTION 3: Fundamentals Strip */}
      <section
        aria-label="Photography fundamentals"
        className="relative z-10 overflow-hidden border-y border-white/10 bg-[#07090C]/92 py-7 sm:py-12"
      >
        <div className="relative z-10">
          {isCompact ? (
            <div className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 font-display text-sm font-semibold tracking-tight text-[#A8B2BC] sm:text-base">
              <span>Rule of thirds</span>
              <span className="text-[#FFD9A0]/50" aria-hidden="true">·</span>
              <span>Golden hour</span>
              <span className="text-[#FFD9A0]/50" aria-hidden="true">·</span>
              <span>Side light</span>
              <span className="text-[#FFD9A0]/50" aria-hidden="true">·</span>
              <span>Leading lines</span>
              <span className="text-[#FFD9A0]/50" aria-hidden="true">·</span>
              <span>Negative space</span>
              <span className="text-[#FFD9A0]/50" aria-hidden="true">·</span>
              <span>Low angle</span>
            </div>
          ) : (
            <ScrollVelocity
              texts={[
                'Rule of thirds   Golden hour   Leading lines   Side light   Negative space   Low angle',
                'Rule of thirds   Golden hour   Leading lines   Side light   Negative space   Low angle',
              ]}
              velocity={52}
              className="font-display text-stroke-camera text-4xl font-bold sm:text-6xl lg:text-7xl"
            />
          )}
        </div>
      </section>

      {/* SECTION 4: What AAKSHA does */}
      <section className="relative z-10 overflow-x-clip bg-[#07090C]/90 px-4 py-14 sm:px-6 sm:py-24">
        <div className="relative z-10 mx-auto max-w-6xl">
          <div className="mb-8 max-w-2xl sm:mb-12">
            {isCompact ? (
              <h2 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl">
                What AAKSHA does
              </h2>
            ) : (
              <ScrollFloat
                as="h2"
                textClassName="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl"
              >
                What AAKSHA does
              </ScrollFloat>
            )}
            <p className="mt-2.5 text-sm text-[#A8B2BC] sm:mt-3 sm:text-base">
              Five focused tools built to coach the shot in your hands, not after you leave the scene.
            </p>
          </div>

          {isCompact ? (
            <div className="space-y-4">
              {featureCards.map((card) => (
                <article
                  key={card.tag}
                  className={`grid w-full grid-cols-1 items-center gap-5 rounded-xl border border-white/12 ${card.bg} p-5 shadow-lg`}
                >
                  <div>
                    <span className="font-mono text-xs text-[#FFD9A0]">{card.tag}</span>
                    <h3 className="font-display mt-1.5 text-xl font-bold text-[#EEF1F4]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#B6C0CA]">{card.description}</p>
                  </div>
                  {card.demo}
                </article>
              ))}
            </div>
          ) : (
            <ScrollStack itemDistance={32} itemStackDistance={18} baseTopOffset={84}>
              {featureCards.map((card) => (
                <ScrollStackItem key={card.tag}>
                  <TiltedCard
                    containerWidth="100%"
                    containerHeight="auto"
                    imageWidth="100%"
                    imageHeight="auto"
                    rotateAmplitude={5.5}
                    scaleOnHover={1.015}
                    glare={0.42}
                    glareColor="#FFD9A0"
                    shadow={0.52}
                    radius={12}
                    smoothness={0.62}
                    intro={false}
                    showTooltip={false}
                  >
                    <article
                      className={`grid w-full grid-cols-1 items-center gap-6 rounded-xl border border-white/14 ${card.bg} p-6 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.95)] sm:p-8 lg:grid-cols-12`}
                    >
                      <div className="lg:col-span-5">
                        <span className="font-mono text-xs text-[#FFD9A0]">{card.tag}</span>
                        <h3 className="font-display mt-2 text-2xl font-bold text-[#EEF1F4] sm:text-3xl">
                          {card.title}
                        </h3>
                        <p className="mt-3 text-sm leading-relaxed text-[#B6C0CA] sm:text-base">
                          {card.description}
                        </p>
                      </div>
                      <div className="lg:col-span-7">{card.demo}</div>
                    </article>
                  </TiltedCard>
                </ScrollStackItem>
              ))}
            </ScrollStack>
          )}
        </div>
      </section>

      {/* SECTION 5: Shooting Modes */}
      <section
        ref={modesSectionRef}
        className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/92 py-14 sm:py-24"
      >
        <div className="mx-auto mb-6 max-w-6xl px-4 text-center sm:px-6">
          {isCompact ? (
            <h2 className="font-display text-2xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-4xl">
              Seven shooting modes
            </h2>
          ) : (
            <ScrollFloat
              as="h2"
              textClassName="font-display text-3xl font-bold tracking-[-0.03em] text-[#EEF1F4] sm:text-5xl"
            >
              Seven shooting modes
            </ScrollFloat>
          )}
          <p className="mx-auto mt-2.5 max-w-xl text-sm text-[#A8B2BC] sm:mt-3 sm:text-base">
            {isCompact
              ? 'Swipe through each mode and tap any frame to launch it in Setup.'
              : 'Scroll or drag across the full optical ribbon, click any frame to focus, or launch the centered mode in Setup.'}
          </p>
        </div>

        {isCompact ? (
          <div className="no-scrollbar flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 sm:px-6">
            {GALLERY_MODES.map((m, idx) => {
              const isSelected = idx === activeModeIndex;
              return (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => {
                    setActiveModeIndex(idx);
                    onSelectModeForSetup(m.mode);
                  }}
                  className={`group relative w-[68vw] max-w-[240px] shrink-0 snap-center overflow-hidden rounded-2xl border text-left transition-colors ${
                    isSelected
                      ? 'border-[#FFD9A0]/60 bg-[#14181D]'
                      : 'border-white/12 bg-[#11151B]'
                  }`}
                >
                  <div className="aspect-[3/4] w-full overflow-hidden bg-[#0A0D11]">
                    <img
                      src={MODE_GALLERY_IMAGES[m.mode]}
                      alt={`${m.label} photography coaching mode`}
                      loading="lazy"
                      className="h-full w-full object-cover object-top"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#07090C] via-[#07090C]/80 to-transparent p-3.5 pt-10">
                    <span className="font-display block text-base font-bold text-[#EEF1F4]">
                      {m.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-[#C6CFD8]">{m.subtitle}</span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div className="relative h-[410px] w-full sm:h-[580px]">
              <FlexCarousel
                items={flexCarouselItems}
                preset="liquid"
                intro="rise"
                fit="portrait"
                cardHeight={0.6}
                gap={18}
                radius={14}
                squeeze={0.22}
                liquid={0.32}
                focusOnClick={true}
                captions={true}
                captureWheel={false}
                scrollProgressRef={modesScrollRef}
                scrollSensitivity={1.25}
                onChange={(idx) => setActiveModeIndex(idx)}
              />
            </div>

            <div className="mt-5 flex justify-center px-4">
              <StarBorder
                type="button"
                onClick={() => onSelectModeForSetup(activeGalleryMode.mode)}
                color="#FFD9A0"
                speed="4.2s"
                innerClassName="min-h-[46px] bg-[#14181D] px-6 py-2.5 text-sm font-semibold text-[#EEF1F4] transition-colors hover:bg-[#C92428] hover:text-white"
              >
                Open {activeGalleryMode.label} mode in Setup
              </StarBorder>
            </div>
          </>
        )}
      </section>

      {/* SECTION 6: Privacy */}
      <section className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/90 px-4 py-16 sm:px-6 sm:py-32">
        <div className="relative z-10 mx-auto max-w-4xl">
          <div className="mb-4 flex items-center gap-2 text-sm text-[#FFD9A0] sm:mb-6">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>Built private by default</span>
          </div>

          {isCompact ? (
            <p className="font-display text-2xl font-bold leading-[1.28] tracking-[-0.025em] text-[#EEF1F4] sm:text-4xl">
              Your photos stay in your browser. Frames go to Gemini only to create your tips, and no photos are permanently stored. Clear everything with one tap.
            </p>
          ) : (
            <ScrollReveal
              baseOpacity={0.16}
              baseRotation={1.5}
              blurStrength={3}
              textClassName="font-display text-3xl font-bold leading-[1.24] tracking-[-0.025em] text-[#EEF1F4] sm:text-5xl"
            >
              Your photos stay in your browser. Frames go to Gemini only to create your tips, and no photos are permanently stored. Clear everything with one tap.
            </ScrollReveal>
          )}
        </div>
      </section>

      {/* SECTION 7: Final Call to Action */}
      <section className="relative z-10 overflow-hidden border-t border-white/10 bg-[#07090C]/94 px-4 pb-32 pt-16 sm:px-6 sm:py-28">
        <div className="relative z-10 mx-auto max-w-4xl text-center">
          {isCompact ? (
            <h2 className="font-display text-3xl font-bold tracking-[-0.035em] text-[#EEF1F4] sm:text-5xl">
              Your next photo starts here
            </h2>
          ) : (
            <ScrollFloat
              as="h2"
              textClassName="font-display text-4xl font-bold tracking-[-0.035em] text-[#EEF1F4] sm:text-6xl"
            >
              Your next photo starts here
            </ScrollFloat>
          )}

          <p className="mx-auto mt-3.5 max-w-lg text-sm text-[#A8B2BC] sm:mt-4 sm:text-base">
            Open your live camera for immediate grease-pencil coaching, or inspect a sample photo on the light table first.
          </p>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:mt-9 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            {isCompact ? (
              <>
                <button
                  type="button"
                  onClick={onOpenCamera}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2.5 rounded-xl bg-[#C92428] px-6 py-3 text-base font-semibold text-white transition-colors active:scale-[0.98] hover:bg-[#AE1E22]"
                >
                  <Camera className="h-5 w-5" aria-hidden="true" />
                  <span>Open camera</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSamplesOpen((prev) => !prev)}
                  className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-xl border border-white/16 bg-[#14181D] px-6 py-3 text-base font-medium text-[#EEF1F4] transition-colors active:scale-[0.98] hover:border-[#FFD9A0]/50"
                >
                  <ImageIcon className="h-4 w-4 text-[#FFD9A0]" aria-hidden="true" />
                  <span>Try with a sample photo</span>
                </button>
              </>
            ) : (
              <>
                <ClickSpark sparkColor="#E5383B" sparkRadius={34} sparkCount={10}>
                  <Magnet padding={44} magnetStrength={4}>
                    <button
                      type="button"
                      onClick={onOpenCamera}
                      className="inline-flex min-h-[52px] items-center gap-2.5 rounded-md bg-[#C92428] px-7 py-3 text-base font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#AE1E22] hover:shadow-[0_14px_34px_-10px_rgba(201,36,40,0.75)]"
                    >
                      <Camera className="h-5 w-5" aria-hidden="true" />
                      <span>Open camera</span>
                    </button>
                  </Magnet>
                </ClickSpark>

                <StarBorder
                  type="button"
                  onClick={() => setSamplesOpen((prev) => !prev)}
                  color="#FFD9A0"
                  speed="4.2s"
                  innerClassName="min-h-[50px] bg-[#14181D] px-6 py-3 text-base font-medium text-[#EEF1F4] transition-colors hover:bg-[#1B2128] hover:text-[#FFD9A0]"
                >
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  <span>Try with a sample photo</span>
                </StarBorder>
              </>
            )}
          </div>

          {samplesOpen && (
            <div className="mt-8 grid grid-cols-1 gap-4 text-left sm:mt-10 sm:grid-cols-3 sm:gap-5">
              {SAMPLE_PHOTOS.map((sample, idx) => {
                const isBusy = loadingSampleId === sample.id;
                if (isCompact) {
                  return (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={Boolean(loadingSampleId)}
                      onClick={() => onLaunchSample(sample)}
                      className="relative overflow-hidden rounded-xl border border-white/14 bg-[#14181D] text-left transition-colors active:scale-[0.98] disabled:opacity-65"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-[#0A0D11] sm:aspect-[4/5]">
                        <img
                          src={sample.url}
                          alt={sample.alt}
                          loading="lazy"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                      <div className="p-3.5">
                        <span className="font-display block text-base font-bold text-[#EEF1F4]">
                          {isBusy ? 'Opening on light table…' : sample.title}
                        </span>
                        <span className="mt-0.5 block text-xs text-[#C6CFD8]">{sample.subtitle}</span>
                      </div>
                    </button>
                  );
                }

                return (
                  <TiltedCard
                    key={sample.id}
                    imageSrc={sample.url}
                    altText={sample.alt}
                    captionText={isBusy ? 'Opening on light table…' : sample.title}
                    containerWidth="100%"
                    containerHeight="260px"
                    imageWidth="100%"
                    imageHeight="260px"
                    rotateAmplitude={11}
                    scaleOnHover={1.04}
                    glare={0.48}
                    glareColor="#FFD9A0"
                    shadow={0.55}
                    radius={12}
                    introDelay={idx * 70}
                    showTooltip={true}
                    onClick={() => {
                      if (!loadingSampleId) onLaunchSample(sample);
                    }}
                    className={loadingSampleId ? 'opacity-65' : ''}
                  >
                    <TiltedCardLayer depth={22}>
                      <div className="flex h-full w-full flex-col justify-end bg-gradient-to-t from-[#0E1114]/92 via-[#0E1114]/35 to-transparent p-4">
                        <span className="font-display block text-base font-bold text-[#EEF1F4]">
                          {isBusy ? 'Opening on light table…' : sample.title}
                        </span>
                        <span className="mt-1 block text-xs text-[#C6CFD8]">{sample.subtitle}</span>
                      </div>
                    </TiltedCardLayer>
                  </TiltedCard>
                );
              })}
            </div>
          )}

          <p className="mt-12 text-xs text-[#96A0AA] sm:mt-14">AAKSHA · Personal photography coach</p>
        </div>
      </section>
    </>
  );
};
