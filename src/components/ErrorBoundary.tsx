import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#f7f6f2] dark:bg-[#0d1512] text-[#17211d] dark:text-[#f1f0eb] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-2xl p-8 text-center">
            <h1 className="font-display text-2xl font-medium mb-3">
              Something interrupted your session
            </h1>
            <p className="text-sm text-[#6e6c63] dark:text-[#9ca8a1] mb-6 leading-relaxed">
              Your local progress is safely stored on this device. Please refresh to return to your counter.
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-xl bg-[#14533d] dark:bg-[#3fa982] text-white dark:text-[#0d1512] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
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
