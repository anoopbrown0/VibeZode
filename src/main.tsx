import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message ? String(error.message).slice(0, 180) : '',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application error boundary caught:', error);
  }

  handleResetAndReload = () => {
    try {
      localStorage.removeItem('vibezode_published_design_v2');
      localStorage.removeItem('monoprompt_saved_ids');
      localStorage.removeItem('wall_of_prompt_liked_ids');
      localStorage.removeItem('wall_of_prompt_theme');
      sessionStorage.clear();
    } catch {
      // ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#08080A] text-[#F4F4F5]">
          <div className="max-w-md text-center space-y-4">
            <h1 className="font-display text-2xl font-bold tracking-tight">Something went wrong</h1>
            <p className="text-sm text-[#A1A1AA]">
              Reload the page to continue browsing Vibezode.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs font-mono text-[#71717A] break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 text-sm font-bold rounded-xl bg-[#F4F4F5] hover:bg-white text-[#09090B] transition-all"
              >
                Reload page
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-white/20 text-[#E4E4E7] hover:bg-white/10 transition-all"
              >
                Reset cache
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', () => {
    try {
      const key = 'vibezode_preload_retried';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });

  const preventPinchZoom = (event: Event) => {
    event.preventDefault();
  };

  const preventMultiTouchZoom = (event: TouchEvent) => {
    if (event.touches.length > 1) {
      event.preventDefault();
    }
  };

  document.addEventListener('gesturestart', preventPinchZoom, { passive: false });
  document.addEventListener('gesturechange', preventPinchZoom, { passive: false });
  document.addEventListener('gestureend', preventPinchZoom, { passive: false });
  document.addEventListener('touchmove', preventMultiTouchZoom, { passive: false });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <AuthProvider>
      <App />
    </AuthProvider>
  </ErrorBoundary>
);

if (typeof window !== 'undefined') {
  const dismissBootLoader = () => {
    const loader = document.getElementById('vz-boot-loader');
    if (!loader) return;
    loader.classList.add('vz-boot-hidden');
    window.setTimeout(() => loader.remove(), 280);
  };
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(dismissBootLoader);
  });
}
