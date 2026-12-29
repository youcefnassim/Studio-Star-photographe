import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, CreditCard, Download, FileText, Plus, RotateCcw, XCircle } from 'lucide-react';
import { downloadCsvFile } from '@/utils/csvExport';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import {
  FieldError,
  Input,
  Label,
  Textarea,
} from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { fetchAdminClients } from '@/features/clients/services/adminClientsService';
import { fetchAdminEvents } from '@/features/events/services/adminEventsService';
import {
  PaymentReceiptModal,
  type ReceiptPaymentData,
} from '@/features/payments/components/PaymentReceiptModal';
import {
  manualPaymentSchema,
  type ManualPaymentValues,
} from '@/features/payments/schemas/paymentSchema';
import {
  fetchAdminPayments,
  fetchEventFinancialSummary,
  recordManualPayment,
  transitionPaymentStatus,
  type EnrichedPaymentRow,
} from '@/features/payments/services/adminPaymentsService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { hasStudioPermission } from '@/lib/permissions/roles';
import type { PaymentMethod, PaymentStatus } from '@/types/domain.types';
import { formatPriceDZD, getLocalIsoDate } from '@/utils/format';
import {
  formatDateFr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

export function AdminPaymentsPage() {
  const { user, studioRole, studioPermissions } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();

  const canWrite = hasStudioPermission(studioRole, 'payments:write', studioPermissions);

  const [statusFilter, setStatusFilter] = useState<PaymentStatus | 'all'>('all');
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | 'all'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [receiptPayment, setReceiptPayment] =
    useState<ReceiptPaymentData | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    payment: EnrichedPaymentRow;
    nextStatus: 'paid' | 'refunded' | 'cancelled';
  } | null>(null);

  const { data: payments, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-payments', statusFilter, methodFilter],
    queryFn: () =>
      fetchAdminPayments({ status: statusFilter, method: methodFilter }),
  });

  const { data: clients } = useQuery({
    queryKey: ['admin-clients', '', false],
    queryFn: () => fetchAdminClients({ includeArchived: false }),
    enabled: canWrite && createOpen,
  });

  const { data: events } = useQuery({
    queryKey: ['admin-events', 'all', ''],
    queryFn: () => fetchAdminEvents(),
    enabled: canWrite && createOpen,
  });

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(manualPaymentSchema),
    defaultValues: {
      client_id: '',
      event_id: '',
      amount: undefined as unknown as number,
      payment_date: getLocalIsoDate(),
      method: 'cash' as PaymentMethod,
      reference: '',
      status: 'paid' as const,
      internal_notes: '',
    },
  });

  const selectedClientId = useWatch({ control, name: 'client_id' }) ?? '';
  const selectedEventId = useWatch({ control, name: 'event_id' }) ?? '';
  const selectedMethod = (useWatch({ control, name: 'method' }) ?? 'cash') as PaymentMethod;
  const selectedStatus = (useWatch({ control, name: 'status' }) ?? 'paid') as 'paid' | 'pending';

  const statusFilterOptions: LuxurySelectOption<PaymentStatus | 'all'>[] = [
    { value: 'all', label: 'Tous les statuts' },
    { value: 'paid', label: 'Encaissé' },
    { value: 'pending', label: 'En attente' },
    { value: 'refunded', label: 'Remboursé' },
    { value: 'cancelled', label: 'Annulé' },
  ];

  const methodFilterOptions: LuxurySelectOption<PaymentMethod | 'all'>[] = [
    { value: 'all', label: 'Toutes les méthodes' },
    { value: 'cash', label: 'Espèces' },
    { value: 'bank_transfer', label: 'Virement bancaire' },
    { value: 'ccp', label: 'CCP' },
    { value: 'other', label: 'Autre' },
  ];

  const methodModalOptions: LuxurySelectOption<PaymentMethod>[] = [
    { value: 'cash', label: 'Espèces' },
    { value: 'bank_transfer', label: 'Virement bancaire' },
    { value: 'ccp', label: 'CCP' },
    { value: 'other', label: 'Autre' },
  ];

  const modalStatusOptions: LuxurySelectOption<'paid' | 'pending'>[] = [
    { value: 'paid', label: 'Encaissé' },
    { value: 'pending', label: 'En attente' },
  ];

  const clientEvents = useMemo(
    () => (events ?? []).filter((e) => e.client_id === selectedClientId),
    [events, selectedClientId],
  );

  const clientOptions = useMemo<LuxurySelectOption<string>[]>(
    () => [
      { value: '', label: 'Choisir un client...' },
      ...(clients ?? []).map((c) => ({
        value: c.id,
        label: c.couple_title,
      })),
    ],
    [clients],
  );

  const clientEventOptions = useMemo<LuxurySelectOption<string>[]>(
    () => [
      { value: '', label: 'Choisir un événement...' },
      ...clientEvents.map((ev) => ({
        value: ev.id,
        label: `${ev.title} (${formatDateFr(ev.event_date)})`,
      })),
    ],
    [clientEvents],
  );

  const summaryQuery = useQuery({
    queryKey: ['event-financial-summary', selectedEventId],
    queryFn: () => fetchEventFinancialSummary(selectedEventId),
    enabled: Boolean(createOpen && selectedEventId),
  });

  const createMutation = useMutation({
    mutationFn: (vals: ManualPaymentValues) =>
      recordManualPayment({
        ...vals,
        recordedBy: user?.id ?? '',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-event-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail'] });
      reset({
        client_id: '',
        event_id: '',
        amount: undefined as unknown as number,
        payment_date: getLocalIsoDate(),
        method: 'cash',
        reference: '',
        status: 'paid',
        internal_notes: '',
      });
      setCreateOpen(false);
      notify({
        tone: 'success',
        title: 'Paiement enregistré',
        description: 'La transaction manuelle est tracée dans le registre.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Enregistrement impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const transitionMutation = useMutation({
    mutationFn: ({
      paymentId,
      status,
    }: {
      paymentId: string;
      status: PaymentStatus;
    }) => transitionPaymentStatus({ paymentId, status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin-event-detail'] });
      queryClient.invalidateQueries({ queryKey: ['event-financial-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-client-detail'] });
      setPendingAction(null);
      notify({
        tone: 'success',
        title: 'Transaction mise à jour',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Opération impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const totalPaid = (payments ?? [])
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const totalPending = (payments ?? [])
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const totalRefundedOrCancelled = (payments ?? [])
    .filter((p) => p.status === 'refunded' || p.status === 'cancelled')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Trésorerie &amp; Contrats (Manuel)
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium text-obsidian">
            Paiements
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {payments && payments.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() =>
                downloadCsvFile({
                  filename: `paiements-studiophotostar-${getLocalIsoDate()}.csv`,
                  headers: [
                    'Date',
                    'Client / Couple',
                    'Événement',
                    'Montant (DZD)',
                    'Méthode',
                    'Référence',
                    'Statut',
                  ],
                  rows: payments.map((p) => [
                    formatDateFr(p.payment_date),
                    p.clientName,
                    p.eventTitle,
                    p.amount,
                    PAYMENT_METHOD_LABELS[p.method] ?? p.method,
                    p.reference ?? '',
                    PAYMENT_STATUS_META[p.status]?.label ?? p.status,
                  ]),
                })
              }
            >
              Exporter CSV
            </Button>
          )}
          {canWrite && (
            <Button
              variant="champagne"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Enregistrer un paiement
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Encaissés (filtre actif)"
          value={formatPriceDZD(totalPaid)}
          accent="success"
        />
        <StatCard
          label="En attente (filtre actif)"
          value={formatPriceDZD(totalPending)}
          accent="warning"
        />
        <StatCard
          label="Remboursés / Annulés (filtre actif)"
          value={formatPriceDZD(totalRefundedOrCancelled)}
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="w-full sm:w-52">
          <LuxurySelect
            value={statusFilter}
            options={statusFilterOptions}
            onChange={(val) => setStatusFilter(val)}
          />
        </div>

        <div className="w-full sm:w-52">
          <LuxurySelect
            value={methodFilter}
            options={methodFilterOptions}
            onChange={(val) => setMethodFilter(val)}
          />
        </div>
      </div>

      {isLoading && <LoadingState rows={5} />}

      {isError && (
        <ErrorState
          description={
            error instanceof Error
              ? error.message
              : 'Impossible de charger les paiements.'
          }
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && payments && payments.length === 0 && (
        <EmptyState
          icon={<CreditCard className="h-5 w-5" />}
          title="Aucun paiement enregistré"
          description="Saisissez ici vos acomptes et soldes manuels (espèces, virement, CCP)."
        />
      )}

      {!isLoading && !isError && payments && payments.length > 0 && (
        <div className="overflow-x-auto rounded-md border border-border-light bg-white shadow-editorial">
          <table className="w-full min-w-[820px] text-start text-sm">
            <thead className="border-b border-border-light bg-ivory/70 text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
              <tr>
                <th className="px-4 py-3.5 text-start">Client &amp; Événement</th>
                <th className="px-4 py-3.5 text-start">Montant</th>
                <th className="px-4 py-3.5 text-start">Méthode &amp; Réf</th>
                <th className="px-4 py-3.5 text-start">Date</th>
                <th className="px-4 py-3.5 text-start">Statut</th>
                <th className="px-4 py-3.5 text-end">Traçabilité</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-light">
              {payments.map((pay) => {
                const meta = PAYMENT_STATUS_META[pay.status];
                return (
                  <tr key={pay.id} className="hover:bg-ivory/40">
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-obsidian">
                        {pay.clientName}
                      </p>
                      <p className="text-xs text-stone-gray">{pay.eventTitle}</p>
                      {pay.internal_notes && (
                        <p className="mt-1 text-xs italic text-stone-gray">
                          Note : {pay.internal_notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-obsidian">
                      {formatPriceDZD(pay.amount)}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="font-medium text-obsidian">
                        {PAYMENT_METHOD_LABELS[pay.method]}
                      </p>
                      {pay.reference && (
                        <p className="text-stone-gray">Réf : {pay.reference}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-gray">
                      {formatDateFr(pay.payment_date)}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-end">
                      <div className="inline-flex items-center gap-1.5">
                        {pay.status === 'paid' && (
                          <Button
                            variant="outline"
                            size="sm"
                            leftIcon={<FileText className="h-3.5 w-3.5 text-champagne-deep" />}
                            onClick={() => setReceiptPayment(pay)}
                          >
                            Reçu PDF
                          </Button>
                        )}
                        {canWrite && (
                          <>
                            {pay.status === 'pending' && (
                              <Button
                                variant="outline"
                                size="sm"
                                leftIcon={<CheckCircle2 className="h-3.5 w-3.5 text-success" />}
                                onClick={() =>
                                  setPendingAction({
                                    payment: pay,
                                    nextStatus: 'paid',
                                  })
                                }
                              >
                                Encaisser
                              </Button>
                            )}
                            {pay.status === 'paid' && (
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<RotateCcw className="h-3.5 w-3.5 text-danger" />}
                                onClick={() =>
                                  setPendingAction({
                                    payment: pay,
                                    nextStatus: 'refunded',
                                  })
                                }
                              >
                                Rembourser
                              </Button>
                            )}
                            {(pay.status === 'pending' || pay.status === 'paid') && (
                              <Button
                                variant="ghost"
                                size="sm"
                                leftIcon={<XCircle className="h-3.5 w-3.5 text-stone-gray" />}
                                onClick={() =>
                                  setPendingAction({
                                    payment: pay,
                                    nextStatus: 'cancelled',
                                  })
                                }
                              >
                                Annuler
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal enregistrement paiement */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Enregistrer un paiement manuel"
        description="Aucune suppression silencieuse : chaque transaction reste auditée."
      >
        <form
          onSubmit={handleSubmit((vals) => createMutation.mutate(vals))}
          className="space-y-4"
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pay-client">Client / Couple *</Label>
              <LuxurySelect
                id="pay-client"
                value={selectedClientId}
                options={clientOptions}
                onChange={(val) => {
                  setValue('client_id', val, { shouldValidate: true });
                  setValue('event_id', '');
                }}
                className="mt-1.5"
              />
              <FieldError message={errors.client_id?.message} />
            </div>

            <div>
              <Label htmlFor="pay-event">Événement associé *</Label>
              <LuxurySelect
                id="pay-event"
                disabled={!selectedClientId}
                value={selectedEventId}
                options={clientEventOptions}
                onChange={(val) =>
                  setValue('event_id', val, { shouldValidate: true })
                }
                className="mt-1.5"
              />
              <FieldError message={errors.event_id?.message} />
            </div>
          </div>

          {summaryQuery.data && (
            <div className="space-y-2 rounded-sm border border-champagne/40 bg-champagne/10 p-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <p className="text-stone-gray">Prix convenu</p>
                  <p className="font-semibold text-obsidian">
                    {formatPriceDZD(summaryQuery.data.agreed_price)}
                  </p>
                </div>
                <div>
                  <p className="text-stone-gray">Déjà encaissé</p>
                  <p className="font-semibold text-success">
                    {formatPriceDZD(summaryQuery.data.total_paid)}
                  </p>
                </div>
                <div>
                  <p className="text-stone-gray">Solde restant</p>
                  <p className="font-semibold text-obsidian">
                    {formatPriceDZD(summaryQuery.data.remaining_balance)}
                  </p>
                </div>
              </div>
              {summaryQuery.data.overpaid_amount > 0 && (
                <p className="rounded-sm border border-warning/40 bg-warning/15 px-2.5 py-1.5 font-medium text-obsidian">
                  Trop-perçu détecté : {formatPriceDZD(summaryQuery.data.overpaid_amount)}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="pay-amount">Montant (DA) *</Label>
              <Input
                id="pay-amount"
                type="number"
                min="1"
                step="100"
                className="mt-1.5"
                {...register('amount')}
              />
              <FieldError message={errors.amount?.message} />
            </div>

            <div>
              <Label htmlFor="pay-date">Date *</Label>
              <Input
                id="pay-date"
                type="date"
                className="mt-1.5"
                {...register('payment_date')}
              />
            </div>

            <div>
              <Label htmlFor="pay-method">Méthode *</Label>
              <LuxurySelect
                id="pay-method"
                value={selectedMethod}
                options={methodModalOptions}
                onChange={(val) => setValue('method', val)}
                className="mt-1.5"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pay-ref">Référence reçu / bordereau</Label>
              <Input
                id="pay-ref"
                className="mt-1.5"
                {...register('reference')}
              />
            </div>
            <div>
              <Label htmlFor="pay-status">Statut</Label>
              <LuxurySelect
                id="pay-status"
                value={selectedStatus}
                options={modalStatusOptions}
                onChange={(val) => setValue('status', val)}
                className="mt-1.5"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="pay-notes">
              Notes internes (masquées aux clients)
            </Label>
            <Textarea
              id="pay-notes"
              className="mt-1.5"
              {...register('internal_notes')}
            />
          </div>

          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              isLoading={createMutation.isPending}
            >
              Enregistrer la transaction
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        isLoading={transitionMutation.isPending}
        tone={pendingAction?.nextStatus === 'paid' ? 'champagne' : 'danger'}
        title={
          pendingAction?.nextStatus === 'paid'
            ? 'Confirmer l’encaissement ?'
            : pendingAction?.nextStatus === 'refunded'
              ? 'Marquer comme remboursé ?'
              : 'Annuler cette transaction ?'
        }
        description={
          pendingAction
            ? `Opération traçable sur le paiement de ${formatPriceDZD(pendingAction.payment.amount)} (${pendingAction.payment.clientName}). La ligne reste conservée dans l'historique et l'audit.`
            : ''
        }
        confirmLabel="Confirmer l'opération"
        onConfirm={() => {
          if (!pendingAction) return;
          transitionMutation.mutate({
            paymentId: pendingAction.payment.id,
            status: pendingAction.nextStatus,
          });
        }}
      />
      <PaymentReceiptModal
        payment={receiptPayment}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );
}

