import { Link } from 'react-router-dom';
import { ROUTES } from '@/app/router/routes';
import { Button } from '@/components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-20 text-center">
      <p className="text-xs font-semibold tracking-[0.25em] uppercase text-champagne-deep">
        Erreur 404
      </p>
      <h1 className="mt-3 font-display text-4xl font-medium text-obsidian sm:text-5xl">
        Page introuvable
      </h1>
      <p className="mt-3 max-w-md text-sm text-stone-gray">
        La page demandée n’existe pas ou a été déplacée.
      </p>
      <div className="mt-8">
        <Link to={ROUTES.HOME}>
          <Button variant="champagne">Retour à l’accueil</Button>
        </Link>
      </div>
    </div>
  );
}

