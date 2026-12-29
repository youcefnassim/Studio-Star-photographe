import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Eye, EyeOff, Lock, Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input } from '@/components/ui/FormControls';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';

const PAGE_SIZE = 50;

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [showAllCodes, setShowAllCodes] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const toggleRowReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const trimmedSearch = search.trim();

  const { data: result, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-audit-logs', trimmedSearch, limit],
    queryFn: async () => {
      const supabase = requireSupabaseClient();
      let query = supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false });

      if (trimmedSearch) {
        const escaped = trimmedSearch.replace(/[%_,]/g, '');
        query = query.or(
          `action.ilike.%${escaped}%,entity_type.ilike.%${escaped}%,entity_id.ilike.%${escaped}%`,
        );
      }

      const { data, count, error: fetchError } = await query.range(0, limit - 1);

      if (fetchError) {
        throw normalizeServiceError(
          fetchError,
          "Impossible de consulter les journaux d'audit.",
        );
      }
      return { rows: data ?? [], total: count ?? (data?.length ?? 0) };
    },
  });

  const filtered = result?.rows ?? [];
  const totalCount = result?.total ?? 0;

  return (
    <div className="space-y-6">
      <div className="border-b border-border-light pb-5">
        <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
          Sécurité &amp; Conformité (Lecture seule)
        </p>
        <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
          Journaux d’Audit
        </h1>
      </div>

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-3 h-4 w-4 -translate-y-1/2 text-stone-gray" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setLimit(PAGE_SIZE);
            }}
            placeholder="Filtrer par action ou table..."
            className="ps-9"
          />
        </div>

        <Button
          type="button"
          variant={showAllCodes ? 'champagne' : 'outline'}
          size="sm"
          leftIcon={
            showAllCodes ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )
          }
          onClick={() => setShowAllCodes((prev) => !prev)}
        >
          {showAllCodes ? 'Masquer tous les codes' : 'Afficher tous les codes'}
        </Button>
      </div>

      {isLoading && <LoadingState rows={6} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : "Impossible de charger les journaux d'audit."
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && filtered.length === 0 && (
        <EmptyState
          icon={<ShieldCheck className="h-5 w-5" />}
          title="Aucun journal trouvé"
          description="Aucune entrée ne correspond à votre filtre actuel."
        />
      )}

      {!isLoading && !isError && filtered.length > 0 && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
            <table className="w-full min-w-[740px] text-start text-xs">
              <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
                <tr>
                  <th className="px-4 py-3 text-start">Date &amp; Heure</th>
                  <th className="px-4 py-3 text-start">Action</th>
                  <th className="px-4 py-3 text-start">Entité</th>
                  <th className="px-4 py-3 text-start">Métadonnées</th>
                </tr>
              </thead>
            <tbody className="divide-y divide-border-light">
              {filtered.map((log) => {
                const isRevealed = showAllCodes || Boolean(revealedIds[log.id]);
                const hasMetadata = Boolean(
                  log.metadata && Object.keys(log.metadata).length > 0,
                );

                return (
                  <tr key={log.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3 whitespace-nowrap text-stone-gray">
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="ivory">{log.action}</Badge>
                    </td>
                    <td className="px-4 py-3 text-obsidian">
                      <span>{log.entity_type}</span>
                      {log.entity_id && (
                        <span className="ms-1.5 text-stone-gray">
                          · {isRevealed ? `${log.entity_id.slice(0, 8)}…` : '••••••••'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {!hasMetadata ? (
                        <span className="text-stone-gray">—</span>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          {isRevealed ? (
                            <span className="font-mono text-[11px] break-all text-obsidian/80">
                              {JSON.stringify(log.metadata)}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-light bg-ivory/70 px-2.5 py-0.5 text-[11px] text-stone-gray">
                              <Lock className="h-3 w-3 text-champagne-deep" />
                              Code masqué
                            </span>
                          )}
                          {!showAllCodes && (
                            <button
                              type="button"
                              onClick={() => toggleRowReveal(log.id)}
                              aria-label={isRevealed ? 'Masquer le code' : 'Afficher le code'}
                              className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-border-light bg-white px-2 py-1 text-[11px] font-medium text-obsidian transition-colors hover:border-champagne hover:text-champagne-deep cursor-pointer"
                            >
                              {isRevealed ? (
                                <EyeOff className="h-3 w-3" />
                              ) : (
                                <Eye className="h-3 w-3" />
                              )}
                              <span>{isRevealed ? 'Masquer' : 'Voir'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          {totalCount > filtered.length && (
            <div className="flex items-center justify-between text-xs text-stone-gray">
              <span>
                {filtered.length} sur {totalCount} entrées affichées
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLimit((prev) => prev + PAGE_SIZE)}
              >
                Charger plus
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

