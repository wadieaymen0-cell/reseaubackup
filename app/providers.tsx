'use client';

import { ErrorBoundary } from '@/components/error-boundary';
import { I18nProviderWrapper } from '@/components/i18n-provider-wrapper';
import { AuthProvider } from '@/lib/auth-context';
import { DatabaseProvider } from '@/lib/db-context';
import { LoadingProvider } from '@/lib/loading-context';
import { MediaViewerProvider } from '@/lib/media-viewer-context';
import { MediaViewer } from '@/components/media-viewer';
import { Navigation } from '@/components/navigation';

export function Providers({ children }: { children: React.ReactNode }) {
  // All providers are client components and handle SSR internally
  // Removed Suspense boundaries as they don't work well with client components
  // Each provider handles its own loading state and renders children immediately
  // This prevents the app from being blocked by provider initialization
  return (
    <ErrorBoundary>
      <I18nProviderWrapper>
        <AuthProvider>
          <DatabaseProvider>
            <LoadingProvider>
              <MediaViewerProvider>
                <Navigation />
                {children}
                <MediaViewer />
              </MediaViewerProvider>
            </LoadingProvider>
          </DatabaseProvider>
        </AuthProvider>
      </I18nProviderWrapper>
    </ErrorBoundary>
  );
}

