import { QueryProvider } from '@/app/providers/QueryProvider';
import { ToastProvider } from '@/app/providers/ToastProvider';
import { AppRouter } from '@/app/router/AppRouter';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { PwaInstallBanner } from '@/components/ui/PwaInstallBanner';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { I18nProvider } from '@/i18n/I18nProvider';

export function App() {
  return (
    <ErrorBoundary>
      <I18nProvider>
        <QueryProvider>
          <ToastProvider>
            <AuthProvider>
              <AppRouter />
              <PwaInstallBanner />
            </AuthProvider>
          </ToastProvider>
        </QueryProvider>
      </I18nProvider>
    </ErrorBoundary>
  );
}

export default App;
