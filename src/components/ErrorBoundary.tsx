import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isQuota = this.state.message.toLowerCase().includes('quota exceeded');

    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-surface border border-line rounded-[var(--radius-card)] p-8 text-center">
          <div className="w-12 h-12 rounded-[var(--radius-button)] bg-red-700/10 dark:bg-red-500/15 border border-red-700/25 dark:border-red-500/35 text-red-800 dark:text-red-300 flex items-center justify-center mx-auto mb-4">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-semibold text-ink mb-2">
            {isQuota ? 'Daily database limit reached' : 'Something went wrong'}
          </h1>
          <p className="text-sm text-muted mb-6 leading-relaxed">
            {isQuota
              ? 'Free daily Firestore usage quota was reached. Quotas reset at midnight Pacific time.'
              : 'We hit an unexpected issue while rendering this screen. Please reload to continue.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[var(--radius-button)] bg-accent text-accent-fg text-sm font-semibold hover:bg-accent-hover transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reload page
          </button>
        </div>
      </div>
    );
  }
}
