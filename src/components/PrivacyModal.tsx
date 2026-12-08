import React, { useEffect } from 'react';
import { ShieldCheck, Trash2, X } from 'lucide-react';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
  onClearSession: () => void;
  photoCount: number;
  cameraActive: boolean;
  liveCoachActive: boolean;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({
  open,
  onClose,
  onClearSession,
  photoCount,
  cameraActive,
  liveCoachActive,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C2126]/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-md border border-[#8E98A1]/50 bg-[#F5F8FA] text-[#23272B]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#8E98A1]/35 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-[#23272B]" aria-hidden="true" />
            <h2 id="privacy-modal-title" className="font-display text-lg font-semibold">
              Privacy & session data
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy panel"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-[#505A63] transition-colors hover:bg-[#E9EEF2] hover:text-[#23272B]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm leading-relaxed text-[#23272B]">
          <p className="text-[#505A63]">
            AAKSHA is built so your photos stay under your control. Nothing is stored in a database or shared with third parties.
          </p>

          <dl className="divide-y divide-[#8E98A1]/30 border-y border-[#8E98A1]/30">
            <div className="py-3">
              <dt className="font-semibold text-[#23272B]">Camera & live meters</dt>
              <dd className="mt-0.5 text-[#505A63]">
                The camera runs only while you are on the Studio screen. Exposure, backlight, and sharpness checks run locally on your device.
              </dd>
            </div>
            <div className="py-3">
              <dt className="font-semibold text-[#23272B]">Gemini photo analysis</dt>
              <dd className="mt-0.5 text-[#505A63]">
                Captured stills — and 512px viewfinder frames only when Live coach is toggled on — are sent to Gemini for coaching feedback and discarded immediately after.
              </dd>
            </div>
            <div className="py-3">
              <dt className="font-semibold text-[#23272B]">Browser storage</dt>
              <dd className="mt-0.5 text-[#505A63]">
                Your photos live in temporary browser memory for this session only. Your setup preferences live in localStorage on this device.
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#505A63] tabular-nums">
            <span>{photoCount} {photoCount === 1 ? 'photo' : 'photos'} in memory</span>
            <span aria-hidden="true">·</span>
            <span>Camera {cameraActive ? 'active' : 'released'}</span>
            <span aria-hidden="true">·</span>
            <span>Live coach {liveCoachActive ? 'on' : 'off'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#8E98A1]/35 px-6 py-4">
          <button
            type="button"
            onClick={() => {
              onClearSession();
              onClose();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md border border-[#D7262E] bg-transparent px-4 py-2 text-sm font-semibold text-[#D7262E] transition-colors hover:bg-[#D7262E] hover:text-white"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear session
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-md bg-[#23272B] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1C2126]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};

export default PrivacyModal;
