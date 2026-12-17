import { Component } from 'react';
import { ErrorState } from '../common/ErrorState';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto max-w-lg p-6">
          <ErrorState
            title="Unexpected application error"
            description="Please reload the page to restore the application."
            onRetry={() => window.location.reload()}
            retryLabel="Reload"
          />
        </div>
      );
    }

    return this.props.children;
  }
}
