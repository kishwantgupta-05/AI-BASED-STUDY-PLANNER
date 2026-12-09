import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
          <div className="max-w-md rounded-2xl border border-[#ECEAE5] bg-white p-8 shadow-sm dark:border-[#262A36] dark:bg-[#161922]">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#DC4545]/10 text-[#DC4545]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-semibold text-[#171923] dark:text-[#F3F4F6]">
              Something went wrong
            </h2>
            <p className="mt-2 text-sm text-[#60616B] dark:text-[#9CA3AF]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#C69235] px-4 py-2 text-sm font-medium text-white hover:bg-[#A97518] transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
