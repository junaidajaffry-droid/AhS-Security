import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  variant?: 'app' | 'section' | 'inline';
  onReset?: () => void;
  resetLabel?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message || error.name
        : typeof error === 'string' && error.trim()
          ? error
          : 'An unexpected application error occurred.';
    return { hasError: true, errorMessage: message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught an error:', error, info);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  private handleReload = () => {
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const { variant = 'section', onReset, resetLabel = 'Return to Dashboard' } = this.props;
    const { errorMessage } = this.state;

    if (variant === 'inline') {
      return (
        <div
          role="alert"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-md"
        >
          <div className="tactile-panel w-full max-w-md rounded-2xl p-6 text-[#111827]">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-bold text-[#111827]">
                  Unable to open dialog
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Something unexpected happened while loading this panel. You can close it and continue working.
                </p>
                {errorMessage && (
                  <pre className="tactile-well mt-2 max-h-28 overflow-auto rounded-xl px-3 py-2 font-mono text-xs whitespace-pre-wrap break-words text-rose-700">
                    {errorMessage}
                  </pre>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={this.handleReset}
                    className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Close Panel
                  </button>
                  <button
                    type="button"
                    onClick={this.handleReload}
                    className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold"
                  >
                    Reload Page
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    const containerClass =
      variant === 'app'
        ? 'flex min-h-screen items-center justify-center bg-[#F6F7F9] p-6 text-[#111827]'
        : 'tactile-panel flex min-h-[360px] items-center justify-center rounded-2xl p-8 text-[#111827]';

    return (
      <div role="alert" className={containerClass}>
        <div className="tactile-panel w-full max-w-lg rounded-2xl p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-[#111827]">
            Something went wrong
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            This view encountered a runtime error. Reload the page or return to the main dashboard to continue.
          </p>
          {errorMessage && (
            <pre className="tactile-well mt-3 max-h-36 overflow-auto rounded-xl px-3.5 py-2.5 text-left font-mono text-xs whitespace-pre-wrap break-words text-rose-700">
              {errorMessage}
            </pre>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onReset && (
              <button
                type="button"
                onClick={this.handleReset}
                className="btn-tactile-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
              >
                {resetLabel}
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload Application
            </button>
          </div>
        </div>
      </div>
    );
  }
}
