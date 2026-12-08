import React, { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'motion/react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

export interface ElasticSliderProps {
  defaultValue?: number;
  value?: number;
  startingValue?: number;
  maxValue?: number;
  className?: string;
  isStepped?: boolean;
  stepSize?: number;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  labels?: string[];
  onChange?: (val: number) => void;
}

const MAX_OVERFLOW = 36;

function decay(value: number, max: number): number {
  if (max === 0) return 0;
  const entry = value / max;
  const sigmoid = 2 * (1 / (1 + Math.exp(-entry)) - 0.5);
  return sigmoid * max;
}

export const ElasticSlider: React.FC<ElasticSliderProps> = ({
  defaultValue = 0,
  value: controlledValue,
  startingValue = 0,
  maxValue = 2,
  className = '',
  isStepped = true,
  stepSize = 1,
  leftIcon,
  rightIcon,
  labels,
  onChange,
}) => {
  const [internalVal, setInternalVal] = useState<number>(defaultValue);
  const currentValue = controlledValue !== undefined ? controlledValue : internalVal;

  const sliderRef = useRef<HTMLDivElement | null>(null);
  const [region, setRegion] = useState<'left' | 'middle' | 'right'>('middle');
  const overflow = useMotionValue(0);
  const smoothOverflow = useSpring(overflow, { stiffness: 360, damping: 24 });
  const scale = useMotionValue(1);
  const smoothScale = useSpring(scale, { stiffness: 320, damping: 22 });
  const reducedMotion = useReducedMotion();

  const leftShift = useTransform(smoothOverflow, (v) => (region === 'left' ? -v * 0.45 : 0));
  const rightShift = useTransform(smoothOverflow, (v) => (region === 'right' ? v * 0.45 : 0));

  const setValueSafe = (next: number) => {
    let clamped = Math.min(Math.max(next, startingValue), maxValue);
    if (isStepped && stepSize > 0) {
      clamped = Math.round((clamped - startingValue) / stepSize) * stepSize + startingValue;
      clamped = Math.min(Math.max(clamped, startingValue), maxValue);
    }
    setInternalVal(clamped);
    onChange?.(clamped);
  };

  const updateFromClientX = (clientX: number) => {
    const el = sliderRef.current;
    if (!el) return;
    const { left, width } = el.getBoundingClientRect();
    const rawRatio = (clientX - left) / width;

    if (clientX < left) {
      setRegion('left');
      overflow.set(reducedMotion ? 0 : decay(left - clientX, MAX_OVERFLOW));
    } else if (clientX > left + width) {
      setRegion('right');
      overflow.set(reducedMotion ? 0 : decay(clientX - (left + width), MAX_OVERFLOW));
    } else {
      setRegion('middle');
      overflow.set(0);
    }

    const mapped = startingValue + rawRatio * (maxValue - startingValue);
    setValueSafe(mapped);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    scale.set(reducedMotion ? 1 : 1.03);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons > 0) {
      updateFromClientX(e.clientX);
    }
  };

  const handlePointerUp = () => {
    overflow.set(0);
    scale.set(1);
    setRegion('middle');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      setValueSafe(currentValue + stepSize);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      setValueSafe(currentValue - stepSize);
    }
  };

  const range = maxValue - startingValue || 1;
  const pct = ((currentValue - startingValue) / range) * 100;

  return (
    <div className={`w-full select-none ${className}`}>
      <motion.div
        style={{ scale: smoothScale }}
        className="flex items-center gap-4"
      >
        {leftIcon && (
          <motion.span style={{ x: leftShift }} className="shrink-0 text-[#9AA4AE]" aria-hidden="true">
            {leftIcon}
          </motion.span>
        )}

        <div
          ref={sliderRef}
          role="slider"
          tabIndex={0}
          aria-label="Photography skill level"
          aria-valuemin={startingValue}
          aria-valuemax={maxValue}
          aria-valuenow={currentValue}
          aria-valuetext={labels?.[currentValue - startingValue] ?? String(currentValue)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className="relative flex h-12 flex-1 cursor-grab touch-none items-center active:cursor-grabbing"
        >
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E5383B] to-[#FFD9A0] transition-[width] duration-150"
              style={{ width: `${pct}%` }}
            />
          </div>

          {/* Step notches */}
          {isStepped &&
            Array.from({ length: Math.floor(range / stepSize) + 1 }).map((_, idx) => {
              const notchPct = (idx / Math.floor(range / stepSize)) * 100;
              return (
                <span
                  key={idx}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#13181E]"
                  style={{
                    left: `${notchPct}%`,
                    backgroundColor: notchPct <= pct ? '#FFD9A0' : '#4F5963',
                  }}
                />
              );
            })}

          {/* Active thumb */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#E5383B] bg-[#EEF1F4] shadow-[0_0_20px_-2px_rgba(229,56,59,0.8)] transition-[left] duration-150"
            style={{ left: `${pct}%` }}
          />
        </div>

        {rightIcon && (
          <motion.span style={{ x: rightShift }} className="shrink-0 text-[#FFD9A0]" aria-hidden="true">
            {rightIcon}
          </motion.span>
        )}
      </motion.div>

      {labels && labels.length > 0 && (
        <div className="mt-2 grid grid-cols-3 gap-2">
          {labels.map((label, idx) => {
            const val = startingValue + idx * stepSize;
            const active = currentValue === val;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setValueSafe(val)}
                className={`min-h-[44px] rounded-lg px-2 py-1.5 text-center text-sm transition-colors ${
                  active
                    ? 'bg-white/[0.06] font-semibold text-[#FFD9A0]'
                    : 'text-[#8E98A1] hover:bg-white/[0.03] hover:text-[#EEF1F4]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ElasticSlider;
