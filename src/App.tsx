import { QueryProvider } from '@/app/providers/QueryProvider';
import { ToastProvider } from '@/app/providers/ToastProvider';
import { AppRouter } from '@/app/router/AppRouter';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PwaInstallBanner } from '@/components/ui/PwaInstallBanner';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { SiteThemeProvider } from '@/features/theme/SiteThemeProvider';
import { I18nProvider } from '@/i18n/I18nProvider';
import { Analytics } from '@vercel/analytics/react';

export function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <QueryProvider>
          <SiteThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <AppRouter />
                <PwaInstallBanner />
                <Analytics />
              </AuthProvider>
            </ToastProvider>
          </SiteThemeProvider>
        </QueryProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
