import { ErrorBoundary as SolidErrorBoundary } from 'solid-js';

const ErrorBoundary = (props) => {
  return (
    <SolidErrorBoundary
      fallback={(err, reset) => (
        <div class="min-h-screen bg-[#090D16] flex items-center justify-center p-6 text-slate-100">
          <div class="bg-[#0F172A] border border-[#1E293B] rounded-2xl p-8 max-w-lg w-full text-center shadow-2xl">
            <div class="w-16 h-16 bg-rose-500/10 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-4 border border-rose-500/20">
              <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
              </svg>
            </div>
            <h2 class="text-xl font-bold text-slate-100 mb-2">Something went wrong</h2>
            <p class="text-slate-400 text-sm mb-6">
              The Admin Panel encountered an unexpected error.
            </p>
            {err && (
              <div class="bg-[#1E293B] p-3 rounded-lg text-left text-xs font-mono text-rose-300 mb-6 overflow-x-auto max-h-32">
                {err.toString()}
              </div>
            )}
            <div class="flex gap-3 justify-center">
              <button
                onClick={() => window.location.reload()}
                class="px-4 py-2 bg-[#1E293B] hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-xl transition cursor-pointer"
              >
                Reload Page
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem('adminToken');
                  localStorage.removeItem('adminUser');
                  window.location.href = '/login';
                }}
                class="px-4 py-2 bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white text-sm font-medium rounded-xl transition shadow-lg shadow-rose-500/25 cursor-pointer"
              >
                Reset Session & Login
              </button>
            </div>
          </div>
        </div>
      )}
    >
      {props.children}
    </SolidErrorBoundary>
  );
};

export default ErrorBoundary;
