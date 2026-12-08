import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ShieldCheck, Trash2, X } from 'lucide-react';
import SpotlightCard from './reactbits/SpotlightCard';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
  onClearSession: () => void | Promise<void>;
  photoCount: number;
  cameraActive: boolean;
  liveCoachActive: boolean;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  onClose,
  onClearSession,
  photoCount,
  cameraActive,
  liveCoachActive,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus the close button once the dialog mounts
    const focusTimer = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== 'Tab') return;
      const container = dialogRef.current;
      if (!container) return;

      const focusables = Array.from(
        container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (e.shiftKey) {
        if (!active || active === first || !container.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !container.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="privacy-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090C]/78 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <SpotlightCard
              spotlightColor="rgba(255, 217, 160, 0.14)"
              className="max-h-[90vh] overflow-y-auto rounded-xl border border-white/12 bg-[#13181E] text-[#EEF1F4] shadow-[0_32px_90px_-24px_rgba(0,0,0,0.85)]"
            >
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-5 w-5 text-[#FFD9A0]" aria-hidden="true" />
                  <h2 id="privacy-modal-title" className="font-display text-lg font-semibold text-[#EEF1F4]">
                    Privacy, permissions & ethical AI
                  </h2>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={onClose}
                  aria-label="Close privacy panel"
                  className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-[#B6C0CA] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-4 px-6 py-5 text-sm leading-relaxed text-[#EEF1F4]">
                <p className="text-[#C6CED6]">
                  AAKSHA is built with consent-first privacy. Photos are never written to disk,
                  stored in a database, or shared with third parties.
                </p>

                <dl className="divide-y divide-white/10 border-y border-white/10">
                  <div className="py-3">
                    <dt className="font-semibold text-[#EEF1F4]">Camera & live meters</dt>
                    <dd className="mt-0.5 text-[#A8B2BC]">
                      Requested only after explicit consent and active only on the Studio screen.
                      Exposure, backlight, and sharpness checks run locally on your device.
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="font-semibold text-[#EEF1F4]">Microphone & spoken tips</dt>
                    <dd className="mt-0.5 text-[#A8B2BC]">
                      AAKSHA never requests microphone permission (<code className="text-[#FFD9A0]">audio: false</code>).
                      Optional spoken Live Coach cues use your browser&apos;s local text-to-speech engine.
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="font-semibold text-[#EEF1F4]">Gemini analysis & volatile cache</dt>
                    <dd className="mt-0.5 text-[#A8B2BC]">
                      Captured stills — and compact viewfinder frames only when Live coach is toggled
                      on — are sent to Gemini for coaching feedback. Raw images are never persisted;
                      text coaching results are held briefly in volatile server memory (up to 5 minutes,
                      keyed by a one-way SHA-256 hash) to prevent duplicate API calls and are wiped
                      immediately on Clear session.
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="font-semibold text-[#EEF1F4]">Technique-only ethical guardrails</dt>
                    <dd className="mt-0.5 text-[#A8B2BC]">
                      Scores rate light, framing, camera position, and posture only — never personal
                      attractiveness, face, skin, weight, age, ethnicity, or identity.
                    </dd>
                  </div>
                  <div className="py-3">
                    <dt className="font-semibold text-[#EEF1F4]">Browser storage</dt>
                    <dd className="mt-0.5 text-[#A8B2BC]">
                      Your photos live in temporary browser memory for this session only. Your setup
                      preferences live in localStorage on this device.
                    </dd>
                  </div>
                </dl>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A8B2BC] tabular-nums">
                  <span>
                    {photoCount} {photoCount === 1 ? 'photo' : 'photos'} in memory
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Camera {cameraActive ? 'active' : 'released'}</span>
                  <span aria-hidden="true">·</span>
                  <span>Microphone blocked</span>
                  <span aria-hidden="true">·</span>
                  <span>Live coach {liveCoachActive ? 'on' : 'off'}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-6 py-4">
                <button
                  type="button"
                  onClick={async () => {
                    await onClearSession();
                    onClose();
                  }}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#FF6B6E]/55 bg-[#C92428]/15 px-4 py-2 text-sm font-semibold text-[#FF8588] transition-colors hover:bg-[#C92428] hover:text-white"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Clear session</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] rounded-lg bg-[#EEF1F4] px-5 py-2 text-sm font-semibold text-[#0E1114] transition-colors hover:bg-white"
                >
                  Done
                </button>
              </div>
            </SpotlightCard>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default PrivacyModal;
