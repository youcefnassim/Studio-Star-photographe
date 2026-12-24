import { Link } from 'react-router-dom';
import { ROUTES } from '@/app/router/routes';
import { Button } from '@/components/ui/Button';
import { useI18n } from '@/hooks/useI18n';

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <p className="text-xs font-semibold tracking-[0.25em] uppercase text-champagne-deep">
        {t.notFound.kicker}
      </p>
      <h1 className="mt-3 font-display text-4xl font-medium text-obsidian sm:text-5xl">
        {t.notFound.title}
      </h1>
      <p className="mt-3 max-w-md text-sm text-stone-gray">
        {t.notFound.description}
      </p>
      <div className="mt-8">
        <Link to={ROUTES.HOME}>
          <Button variant="champagne">{t.notFound.cta}</Button>
        </Link>
      </div>
    </div>
  );
}

