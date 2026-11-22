import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Dinfolio ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 max-w-lg mx-auto my-12 rounded-[20px] bg-[#EFF1F5] dark:bg-slate-900 border border-[#CCD3DE] dark:border-slate-800 text-center shadow-lg">
          <h2 className="text-xl font-bold text-[#111923] dark:text-white mb-2">
            Something went wrong
          </h2>
          <p className="text-xs text-[#435269] dark:text-slate-400 mb-4 font-mono break-words">
            {this.state.error?.message || 'An unexpected error occurred while rendering this page.'}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-4 py-2 text-xs font-bold rounded-[11px] bg-[#00B98B] hover:bg-[#059669] text-[#071C17] shadow-sm transition cursor-pointer"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
