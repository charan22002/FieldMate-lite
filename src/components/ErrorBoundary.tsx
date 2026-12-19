import React from 'react';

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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error && parsed.operationType) {
          friendly = `Database access issue (${parsed.operationType}${parsed.path ? ` on ${parsed.path}` : ''}): ${parsed.error}`;
        }
      } catch {
        // leave message as-is
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F6F2] p-6 text-slate-900 dark:bg-[#000000] dark:text-white">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-xl dark:border-[#2B3A1B] dark:bg-[#171F0D]">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Something went wrong
            </h1>
            <p className="mt-2 break-words text-sm text-slate-600 dark:text-[#A5B09A]">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[46px] items-center justify-center rounded-2xl bg-[#C6FF33] px-6 text-sm font-bold text-[#0A0F05] hover:bg-[#b8f028]"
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
