import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input } from '@/components/ui/FormControls';
import { requireSupabaseClient } from '@/lib/supabase/client';
import { normalizeServiceError } from '@/services/supabaseService';

export function AdminAuditLogsPage() {
  const [search, setSearch] = useState('');

  const { data: logs, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: async () => {
      const supabase = requireSupabaseClient();
      const { data, error: fetchError } = await supabase
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (fetchError) {
        throw normalizeServiceError(
          fetchError,
          "Impossible de consulter les journaux d'audit.",
        );
      }
      return data ?? [];
    },
  });

  const q = search.trim().toLowerCase();
  const filtered = (logs ?? []).filter(
    (log) =>
      !q ||
      log.action.toLowerCase().includes(q) ||
      log.entity_type.toLowerCase().includes(q) ||
      (log.entity_id ?? '').toLowerCase().includes(q),
  );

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

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-stone-gray" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filtrer par action ou table..."
          className="pl-9"
        />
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
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3">Date &amp; Heure</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Entité</th>
                <th className="px-4 py-3">Métadonnées</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-ivory/40">
                  <td className="px-4 py-3 whitespace-nowrap text-stone-gray">
                    {new Date(log.created_at).toLocaleString('fr-FR')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone="ivory">{log.action}</Badge>
                  </td>
                  <td className="px-4 py-3 text-obsidian">
                    {log.entity_type}
                    {log.entity_id ? ` · ${log.entity_id.slice(0, 8)}…` : ''}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-stone-gray">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

