'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';

// Safe translation function that doesn't depend on i18n provider
function safeTranslate(key: string, fallback: string): string {
  try {
    // Try to use i18n if available, but don't fail if it's not
    if (typeof window !== 'undefined') {
      // Check if translations are loaded
      const stored = sessionStorage.getItem('i18n_loaded');
      if (stored === 'true') {
        // Try to get translation, but fallback if it fails
        try {
          // This is a minimal implementation that doesn't require the full i18n context
          return fallback;
        } catch {
          return fallback;
        }
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [isChunkError, setIsChunkError] = useState(false);
  
  useEffect(() => {
    console.error('Application error:', error);
    console.error('Error name:', error?.name);
    console.error('Error message:', error?.message);
    console.error('Error stack:', error?.stack);
    console.error('Error digest:', error?.digest);

    // Check if it's a ChunkLoadError
    const chunkError = error?.name === 'ChunkLoadError' || error?.message?.includes('Loading chunk');
    setIsChunkError(chunkError);

    // If it's a ChunkLoadError, automatically reload the page after a short delay
    if (chunkError) {
      const timer = setTimeout(() => {
        window.location.reload();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const handleReload = () => {
    window.location.reload();
  };

  // Use fallback text that doesn't require i18n
  const title = safeTranslate('errors.somethingWentWrong', 'Something went wrong');
  const message = isChunkError
    ? safeTranslate('errors.pageBeingUpdated', 'The application is being updated. Reloading...')
    : safeTranslate('errors.unexpectedError', 'An unexpected error occurred. Please try again.');
  const reloadText = safeTranslate('errors.reloadPage', 'Reload Page');
  const tryAgainText = safeTranslate('errors.tryAgain', 'Try Again');

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 to-orange-50 p-4">
      <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-8 text-center">
        <div className="mb-6">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg
              className="w-8 h-8 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            {title}
          </h2>
          <p className="text-gray-600 mb-6">
            {message}
          </p>
          
          {/* Show error details in development */}
          {process.env.NODE_ENV === 'development' && error && (
            <details className="mt-4 text-left">
              <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700 mb-2">
                Error Details (Development Only)
              </summary>
              <pre className="text-xs text-gray-600 bg-gray-100 p-3 rounded overflow-auto max-h-48">
                {error.message}
                {error.stack && `\n\nStack:\n${error.stack}`}
                {error.digest && `\n\nDigest: ${error.digest}`}
              </pre>
            </details>
          )}
        </div>

        <div className="space-y-3">
          <Button
            onClick={handleReload}
            className="w-full bg-amber-500 hover:bg-amber-600"
          >
            {reloadText}
          </Button>
          <Button
            onClick={reset}
            variant="outline"
            className="w-full"
          >
            {tryAgainText}
          </Button>
        </div>
      </div>
    </div>
  );
}
