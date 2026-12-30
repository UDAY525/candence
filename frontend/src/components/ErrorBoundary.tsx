import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { CadenceLogo } from './CadenceLogo';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public override state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected rendering issue occurred.',
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Cadence UI error boundary caught:', error, info);
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen cadence-sun-glow flex items-center justify-center p-6">
          <div className="w-full max-w-md cadence-card p-8 text-center space-y-5">
            <div className="flex justify-center">
              <CadenceLogo size={40} />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[var(--c-ink)]">Something paused unexpectedly</h1>
              <p className="mt-1.5 text-sm text-[var(--c-ink-muted)]">
                Your focus timers and standups are safely stored on the server.
              </p>
              {this.state.message && (
                <p className="mt-3 rounded-xl bg-[var(--c-sun-soft)] border border-[var(--c-sun-border)] px-3 py-2 text-xs text-[var(--c-sun-text)] font-mono break-words">
                  {this.state.message}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--c-accent)] hover:bg-[var(--c-accent-hover)] text-white text-sm font-semibold px-5 py-2.5 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              Reload Cadence
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
