import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('AAKSHA UI boundary caught error:', error, info.componentStack);
    }
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-[#0E1114] px-6 text-center text-[#EEF1F4]"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#FFD9A0]">
            AAKSHA Photography Coach
          </p>
          <h1 className="font-display mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Something interrupted this view
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-[#9AA4AE]">
            Your photos stay strictly in temporary browser memory and were never uploaded elsewhere.
            Reset the view to continue coaching.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[44px] rounded-lg bg-[#E5383B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#c82d30]"
            >
              Try again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] rounded-lg border border-white/15 bg-white/8 px-5 py-2.5 text-sm font-semibold text-[#EEF1F4] transition-colors hover:bg-white/15"
            >
              Reload session
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
