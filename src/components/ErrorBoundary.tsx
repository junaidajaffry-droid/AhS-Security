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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Unable to open dialog
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Something unexpected happened while loading this panel. You can close it and continue working.
                </p>
                {errorMessage && (
                  <pre className="mt-2 max-h-28 overflow-auto rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 font-mono text-xs whitespace-pre-wrap break-words text-rose-800">
                    {errorMessage}
                  </pre>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={this.handleReset}
                    className="rounded-lg bg-[#0a1628] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1e293b]"
                  >
                    Close Panel
                  </button>
                  <button
                    type="button"
                    onClick={this.handleReload}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
        ? 'flex min-h-screen items-center justify-center bg-[#f1f5f9] p-6 text-[#0f172a]'
        : 'flex min-h-[360px] items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-[#0f172a]';

    return (
      <div role="alert" className={containerClass}>
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h2 className="mt-4 font-display text-lg font-bold text-slate-900">
            Something went wrong
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            This view encountered a runtime error. Reload the page or return to the main dashboard to continue.
          </p>
          {errorMessage && (
            <pre className="mt-3 max-h-36 overflow-auto rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-left font-mono text-xs whitespace-pre-wrap break-words text-rose-800">
              {errorMessage}
            </pre>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {onReset && (
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a1628] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1e293b]"
              >
                {resetLabel}
              </button>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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
