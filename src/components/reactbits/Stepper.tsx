import React, { Children, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import SpotlightCard from './SpotlightCard';
import ClickSpark from './ClickSpark';

export interface StepProps {
  children: React.ReactNode;
}

export const Step: React.FC<StepProps> = ({ children }) => {
  return <div className="w-full">{children}</div>;
};

export interface StepperProps {
  children: React.ReactNode;
  initialStep?: number;
  onStepChange?: (step: number) => void;
  onFinalStepCompleted?: () => void;
  stepCircleContainerClassName?: string;
  stepContainerClassName?: string;
  contentClassName?: string;
  footerClassName?: string;
  backButtonText?: string;
  nextButtonText?: string;
  completeButtonText?: string;
  canProceed?: (currentStep: number) => boolean;
  stepTitles?: string[];
}

export const Stepper: React.FC<StepperProps> = ({
  children,
  initialStep = 1,
  onStepChange,
  onFinalStepCompleted,
  stepCircleContainerClassName = '',
  stepContainerClassName = '',
  contentClassName = '',
  footerClassName = '',
  backButtonText = 'Back',
  nextButtonText = 'Continue',
  completeButtonText = 'Open Studio',
  canProceed,
  stepTitles = [],
}) => {
  const [currentStep, setCurrentStep] = useState<number>(initialStep);
  const [direction, setDirection] = useState<number>(1);
  const reducedMotion = useReducedMotion();

  const stepsArray = Children.toArray(children);
  const totalSteps = stepsArray.length;
  const isLastStep = currentStep === totalSteps;
  const proceedAllowed = canProceed ? canProceed(currentStep) : true;

  const updateStep = (next: number) => {
    setDirection(next > currentStep ? 1 : -1);
    setCurrentStep(next);
    onStepChange?.(next);
  };

  const handleBack = () => {
    if (currentStep > 1) {
      updateStep(currentStep - 1);
    }
  };

  const handleNext = () => {
    if (!proceedAllowed) return;
    if (isLastStep) {
      onFinalStepCompleted?.();
    } else {
      updateStep(currentStep + 1);
    }
  };

  return (
    <SpotlightCard
      spotlightColor="rgba(255, 217, 160, 0.1)"
      className={`w-full rounded-xl border border-white/10 bg-[#13181E]/95 shadow-[0_28px_80px_-28px_rgba(0,0,0,0.85)] ${stepCircleContainerClassName}`}
    >
      {/* Step progress rail */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-white/10 px-5 py-4 sm:px-7 ${stepContainerClassName}`}
      >
        {stepsArray.map((_, idx) => {
          const stepNumber = idx + 1;
          const isCompleted = currentStep > stepNumber;
          const isActive = currentStep === stepNumber;

          return (
            <React.Fragment key={stepNumber}>
              <button
                type="button"
                disabled={stepNumber > currentStep && !proceedAllowed}
                onClick={() => {
                  if (
                    stepNumber < currentStep ||
                    (stepNumber === currentStep + 1 && proceedAllowed)
                  ) {
                    updateStep(stepNumber);
                  }
                }}
                aria-current={isActive ? 'step' : undefined}
                className="group flex min-h-[44px] items-center gap-2.5 text-left transition-transform duration-150 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
              >
                <motion.span
                  animate={
                    reducedMotion
                      ? undefined
                      : { scale: isActive ? 1.08 : 1 }
                  }
                  transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors ${
                    isActive
                      ? 'border-[#C92428] bg-[#C92428] text-white shadow-[0_0_20px_-4px_rgba(201,36,40,0.85)]'
                      : isCompleted
                        ? 'border-[#FFD9A0]/60 bg-[#FFD9A0]/15 text-[#FFD9A0]'
                        : 'border-white/20 bg-white/[0.03] text-[#8E98A1]'
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    stepNumber
                  )}
                </motion.span>
                {stepTitles[idx] && (
                  <span
                    className={`whitespace-nowrap text-xs transition-colors sm:text-sm ${
                      isActive
                        ? 'inline font-semibold text-[#EEF1F4]'
                        : isCompleted
                          ? 'hidden text-[#C6CED6] sm:inline'
                          : 'hidden text-[#8E98A1] group-hover:text-[#EEF1F4] sm:inline'
                    }`}
                  >
                    {stepTitles[idx]}
                  </span>
                )}
              </button>
              {stepNumber < totalSteps && (
                <div className="h-px flex-1 overflow-hidden bg-white/10" aria-hidden="true">
                  <motion.div
                    className="h-full origin-left bg-gradient-to-r from-[#E5383B] to-[#FFD9A0]"
                    initial={false}
                    animate={{ scaleX: isCompleted ? 1 : 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.38, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Step content */}
      <div className={`relative overflow-hidden px-5 py-6 sm:px-7 sm:py-8 ${contentClassName}`}>
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={currentStep}
            custom={direction}
            initial={
              reducedMotion
                ? false
                : { opacity: 0, x: direction > 0 ? 28 : -28, filter: 'blur(4px)' }
            }
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={
              reducedMotion
                ? undefined
                : { opacity: 0, x: direction > 0 ? -28 : 28, filter: 'blur(4px)' }
            }
            transition={{ duration: reducedMotion ? 0 : 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {stepsArray[currentStep - 1]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer actions */}
      <div
        className={`flex items-center justify-between gap-4 border-t border-white/10 bg-[#0E1114]/45 px-5 py-4 sm:px-7 ${footerClassName}`}
      >
        <div>
          {currentStep > 1 && (
            <button
              type="button"
              onClick={handleBack}
              className="min-h-[44px] rounded-lg border border-white/15 bg-white/[0.03] px-4 py-2 text-sm font-medium text-[#EEF1F4] transition-all duration-150 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/[0.08]"
            >
              {backButtonText}
            </button>
          )}
        </div>
        <ClickSpark sparkColor="#FFD9A0" sparkCount={8} sparkRadius={26}>
          <button
            type="button"
            onClick={handleNext}
            disabled={!proceedAllowed}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#C92428] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_28px_-10px_rgba(201,36,40,0.75)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#AE1E22] disabled:cursor-not-allowed disabled:bg-white/15 disabled:text-[#9AA4AE] disabled:shadow-none disabled:hover:translate-y-0"
          >
            <span>{isLastStep ? completeButtonText : nextButtonText}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </ClickSpark>
      </div>
    </SpotlightCard>
  );
};

export default Stepper;
