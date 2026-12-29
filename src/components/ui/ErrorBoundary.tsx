import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

const BOUNDARY_COPY = {
  fr: {
    title: 'Une interruption inattendue est survenue',
    fallback: 'Nous vous invitons à recharger la page.',
    reload: 'Revenir à l’accueil',
  },
  en: {
    title: 'An unexpected interruption occurred',
    fallback: 'Please reload the page.',
    reload: 'Back to home',
  },
  ar: {
    title: 'حدث توقّف غير متوقّع',
    fallback: 'يرجى إعادة تحميل الصفحة.',
    reload: 'العودة إلى الرئيسية',
  },
} as const;

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Erreur inattendue dans l’application.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Studio Photostar ErrorBoundary:', error, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false, errorMessage: null });
    const target = window.location.pathname.startsWith('/admin')
      ? '/admin/dashboard'
      : window.location.pathname.startsWith('/client')
        ? '/client/dashboard'
        : '/';
    window.location.assign(target);
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const lang =
        typeof document !== 'undefined' ? document.documentElement.lang : 'fr';
      const copy =
        lang === 'en' || lang === 'ar' ? BOUNDARY_COPY[lang] : BOUNDARY_COPY.fr;

      return (
        <div
          role="alert"
          className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 py-20 text-center text-obsidian"
        >
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-danger/12 text-danger">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-4xl font-medium">
            {copy.title}
          </h1>
          <p className="mt-3 max-w-md text-sm text-stone-gray">
            {this.state.errorMessage ?? copy.fallback}
          </p>
          <Button
            variant="champagne"
            className="mt-7"
            leftIcon={<RefreshCw className="h-4 w-4" />}
            onClick={this.handleReload}
          >
            {copy.reload}
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

