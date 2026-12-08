import React, { Children, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check } from 'lucide-react';
import { useReducedMotion } from '../../hooks/useReducedMotion';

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
    <div
      className={`w-full rounded-md border border-[#8E98A1]/40 bg-[#F5F8FA] ${stepCircleContainerClassName}`}
    >
      {/* Step progress rail */}
      <div
        className={`flex items-center justify-between gap-2 border-b border-[#8E98A1]/30 px-5 py-4 sm:px-7 ${stepContainerClassName}`}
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
                  if (stepNumber < currentStep || (stepNumber === currentStep + 1 && proceedAllowed)) {
                    updateStep(stepNumber);
                  }
                }}
                aria-current={isActive ? 'step' : undefined}
                className="group flex min-h-[44px] items-center gap-2.5 text-left disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums transition-colors ${
                    isActive
                      ? 'border-[#D7262E] bg-[#D7262E] text-white'
                      : isCompleted
                        ? 'border-[#23272B] bg-[#23272B] text-white'
                        : 'border-[#8E98A1] bg-transparent text-[#505A63]'
                  }`}
                >
                  {isCompleted ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : stepNumber}
                </span>
                {stepTitles[idx] && (
                  <span
                    className={`hidden text-sm sm:inline whitespace-nowrap ${
                      isActive ? 'font-semibold text-[#23272B]' : 'text-[#505A63]'
                    }`}
                  >
                    {stepTitles[idx]}
                  </span>
                )}
              </button>
              {stepNumber < totalSteps && (
                <div className="h-px flex-1 bg-[#8E98A1]/35" aria-hidden="true">
                  <div
                    className="h-full bg-[#23272B] transition-all duration-300"
                    style={{ width: isCompleted ? '100%' : '0%' }}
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
            initial={reducedMotion ? false : { opacity: 0, x: direction > 0 ? 24 : -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, x: direction > 0 ? -24 : 24 }}
            transition={{ duration: reducedMotion ? 0 : 0.22, ease: [0.16, 1, 0.3, 1] }}
          >
            {stepsArray[currentStep - 1]}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer actions */}
      <div
        className={`flex items-center justify-between gap-4 border-t border-[#8E98A1]/30 px-5 py-4 sm:px-7 ${footerClassName}`}
      >
        <div>
          {currentStep > 1 && (
            <button
              type="button"
              onClick={handleBack}
              className="min-h-[44px] rounded-md border border-[#8E98A1]/60 bg-transparent px-4 py-2 text-sm font-medium text-[#23272B] transition-colors hover:border-[#23272B]"
            >
              {backButtonText}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={handleNext}
          disabled={!proceedAllowed}
          className="min-h-[44px] rounded-md bg-[#D7262E] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#BE1F26] disabled:cursor-not-allowed disabled:bg-[#8E98A1]"
        >
          {isLastStep ? completeButtonText : nextButtonText}
        </button>
      </div>
    </div>
  );
};

export default Stepper;
