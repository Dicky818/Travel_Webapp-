import React from 'react';

export interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'Unexpected error';
    return { hasError: true, message };
  }

  override render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24, maxWidth: 520, margin: '40px auto' }} className="panel-card">
          <h2 style={{ margin: '0 0 8px' }}>Global Travel Pro</h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>{this.state.message}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => this.setState({ hasError: false, message: '' })}
            >
              Try Again
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => window.location.reload()}
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
