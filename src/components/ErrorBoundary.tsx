import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FFFDF9] text-[#34284A]">
          <div className="max-w-md w-full border-2 border-[#34284A] rounded-2xl p-6 shadow-xl">
            <p className="text-xs font-bold tracking-[0.2em] uppercase opacity-70 mb-2">
              Gelato Lab
            </p>
            <h2 className="text-xl font-bold mb-3">Something interrupted the studio</h2>
            <p className="text-sm opacity-80 mb-5 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="px-4 py-2 border-2 border-[#34284A] rounded-lg text-xs font-bold tracking-[0.16em] uppercase hover:bg-[#34284A] hover:text-[#FFFDF9] transition-colors cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
