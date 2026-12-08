import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('NEXUS ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      let friendlyNote = 'Something slipped out of place, but your saved data is safe.';
      if (this.state.errorMessage.includes('Quota exceeded')) {
        friendlyNote = 'Cloud Firestore daily free-tier quota was reached. Quota resets at midnight Pacific.';
      } else if (this.state.errorMessage.includes('permission') || this.state.errorMessage.includes('PERMISSION_DENIED')) {
        friendlyNote = 'A Firestore permission check blocked that operation. Please verify you are signed in with a verified Google account.';
      }

      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
          <div className="max-w-lg w-full rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8">
            <div className="flex items-center gap-3 text-[var(--status-danger)] mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)]">
                Take a breath — let us recover
              </h1>
            </div>
            <p className="text-sm text-[var(--text-secondary)] leading-relaxed mb-4">
              {friendlyNote}
            </p>
            <pre className="text-xs font-mono-tabular p-3 rounded-xl bg-[var(--bg-elevated)] text-[var(--text-muted)] overflow-auto max-h-40 mb-6 whitespace-pre-wrap break-all">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--accent-primary)] text-[var(--accent-text)] text-sm font-medium hover:opacity-95 transition-opacity"
            >
              <RotateCcw className="w-4 h-4" />
              Return to NEXUS
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
