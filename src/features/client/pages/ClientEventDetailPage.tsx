import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  FileText,
  FolderOpen,
  MapPin,
  PenLine,
} from 'lucide-react';
import { ROUTES, routeBuilders } from '@/app/router/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/Card';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/DataState';
import { Input, Label } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { StatCard } from '@/components/ui/StatCard';
import { fetchClientEventDetail } from '@/features/client/services/clientPortalService';
import { EventContractModal } from '@/features/events/components/EventContractModal';
import { ServiceContractDocument } from '@/features/events/components/ServiceContractDocument';
import {
  fetchEventContract,
  signEventContract,
} from '@/features/events/services/contractService';
import type { ServiceContractData } from '@/features/events/utils/contractDefaults';
import {
  PaymentReceiptModal,
  type ReceiptPaymentData,
} from '@/features/payments/components/PaymentReceiptModal';
import { useAuth } from '@/hooks/useAuth';
import { useI18n } from '@/hooks/useI18n';
import { useToast } from '@/hooks/useToast';
import { formatPriceDZD } from '@/utils/format';
import {
  EVENT_STATUS_META,
  formatDateFr,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

export function ClientEventDetailPage() {
  const { eventId = '' } = useParams<{ eventId: string }>();
  const { user, profile, clientMemberships } = useAuth();
  const { locale, t } = useI18n();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [contractOpen, setContractOpen] = useState(false);
  const [signModalOpen, setSignModalOpen] = useState(false);
  const [signedName, setSignedName] = useState(profile?.full_name ?? '');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [receiptPayment, setReceiptPayment] =
    useState<ReceiptPaymentData | null>(null);

  const openSignModal = () => {
    setSignedName(profile?.full_name ?? '');
    setAgreedTerms(false);
    setSignModalOpen(true);
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['client-event-detail', eventId],
    queryFn: () => fetchClientEventDetail(eventId),
    enabled: Boolean(eventId),
  });

  const contractQuery = useQuery({
    queryKey: ['client-event-contract', eventId],
    queryFn: () => fetchEventContract(eventId),
    enabled: Boolean(eventId),
  });

  const signMutation = useMutation({
    mutationFn: () => {
      if (!contractQuery.data?.id || !user?.id) {
        throw new Error('Contrat introuvable.');
      }
      return signEventContract({
        contractId: contractQuery.data.id,
        signedName,
        signedBy: user.id,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['client-event-contract', eventId],
      });
      setSignModalOpen(false);
      notify({
        tone: 'success',
        title: 'Contrat signé électroniquement',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: t.common.errorTitle,
        description: err instanceof Error ? err.message : 'Erreur',
      });
    },
  });

  if (isLoading) return <LoadingState rows={4} />;

  if (isError || !data) {
    return (
      <ErrorState
        description={
          error instanceof Error ? error.message : t.common.errorTitle
        }
        onRetry={() => void refetch()}
      />
    );
  }

  const { event, albums, payments, financialSummary } = data;
  const meta = EVENT_STATUS_META[event.status];
  const savedContractData =
    (contractQuery.data?.contract_data as unknown as Partial<ServiceContractData> | null) ??
    null;
  const clientSignature =
    contractQuery.data?.client_signed_at &&
    contractQuery.data?.client_signed_name
      ? {
          name: contractQuery.data.client_signed_name,
          signedAt: contractQuery.data.client_signed_at,
        }
      : null;

  return (
    <div className="space-y-8">
      <div className="border-b border-border-light pb-6">
        <Link
          to={ROUTES.CLIENT_EVENTS}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-gray hover:text-obsidian"
        >
          <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
          {t.client.backEvents}
        </Link>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-3xl font-medium text-obsidian sm:text-4xl">
              {event.title}
            </h1>
            <Badge tone={meta.tone}>{t.statuses.event[event.status]}</Badge>
          </div>

          <Button
            variant="outline"
            size="sm"
            leftIcon={<FileText className="h-4 w-4" />}
            onClick={() => setContractOpen(true)}
          >
            {t.adminNav.contracts}
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-5 text-sm text-stone-gray">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4 text-champagne-deep" />
            {formatDateFr(event.event_date, locale)}
            {event.start_time ? ` · ${event.start_time.slice(0, 5)}` : ''}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-champagne-deep" />
            {event.venue}
          </span>
        </div>
      </div>

      {/* Résumé financier client (sans notes internes) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={t.client.agreedPrice}
          value={formatPriceDZD(financialSummary.agreed_price, locale)}
          icon={<CreditCard className="h-4 w-4" />}
        />
        <StatCard
          label={t.client.totalPaid}
          value={formatPriceDZD(financialSummary.total_paid, locale)}
          icon={<CreditCard className="h-4 w-4" />}
          accent="success"
        />
        <StatCard
          label={t.client.remainingBalance}
          value={formatPriceDZD(financialSummary.remaining_balance, locale)}
          icon={<CreditCard className="h-4 w-4" />}
          accent={
            financialSummary.remaining_balance > 0 ? 'warning' : 'success'
          }
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-champagne-deep" />
              {t.client.publishedAlbumsCount} ({albums.length})
            </CardTitle>
            <CardDescription>{t.client.publishedAlbumsDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {albums.length === 0 ? (
              <EmptyState
                title={t.client.noAlbumTitle}
                description={t.client.noAlbumDesc}
              />
            ) : (
              <ul className="space-y-3">
                {albums.map((album) => (
                  <li
                    key={album.id}
                    className="flex items-center justify-between gap-3 rounded-sm border border-border-light p-3.5"
                  >
                    <div>
                      <p className="font-medium text-obsidian">{album.title}</p>
                      <p className="text-xs text-stone-gray">
                        {t.client.publishedOn} {formatDateFr(album.published_at, locale)}
                      </p>
                    </div>
                    <Link to={routeBuilders.clientAlbumDetail(album.id)}>
                      <Button variant="champagne" size="sm">
                        {t.common.open}
                      </Button>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="inline-flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-champagne-deep" />
              {t.client.paymentsTitle}
            </CardTitle>
            <CardDescription>{t.client.paymentsDesc}</CardDescription>
          </CardHeader>
          <CardContent>
            {payments.length === 0 ? (
              <EmptyState
                title={t.client.noPaymentsTitle}
                description={t.client.noPaymentsDesc}
              />
            ) : (
              <ul className="divide-y divide-border-light text-sm">
                {payments.map((pay) => (
                  <li
                    key={pay.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <p className="font-semibold text-obsidian">
                        {formatPriceDZD(pay.amount, locale)} ·{' '}
                        {t.statuses.paymentMethod[pay.method]}
                      </p>
                      <p className="text-xs text-stone-gray">
                        {formatDateFr(pay.payment_date, locale)}
                        {pay.reference ? ` · ${pay.reference}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {pay.status === 'paid' && (
                        <Button
                          variant="outline"
                          size="sm"
                            onClick={() =>
                              setReceiptPayment({
                                ...pay,
                                clientName: clientMemberships[0]?.coupleTitle ?? '',
                                eventTitle: event.title,
                              })
                            }
                          >
                            {t.client.receiptPdfBtn}
                          </Button>
                      )}
                      <Badge tone={PAYMENT_STATUS_META[pay.status].tone}>
                        {t.statuses.payment[pay.status]}
                      </Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {contractQuery.data && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="inline-flex items-center gap-2">
                <FileText className="h-4 w-4 text-champagne-deep" />
                {t.client.contractOfficialTitle}
              </CardTitle>
              <CardDescription>
                {contractQuery.data.client_signed_at
                  ? `${t.client.contractSignedLabel} ${contractQuery.data.client_signed_name} — ${formatDateFr(contractQuery.data.client_signed_at, locale)}`
                  : t.client.contractPendingSignLabel}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {contractQuery.data.client_signed_at ? (
                <Badge tone="success">
                  <CheckCircle2 className="me-1 h-3.5 w-3.5" />
                  {t.client.contractSignedBadge}
                </Badge>
              ) : (
                <Button
                  variant="champagne"
                  size="sm"
                  leftIcon={<PenLine className="h-3.5 w-3.5" />}
                  onClick={openSignModal}
                >
                  {t.client.signContractBtn}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <ServiceContractDocument
              data={contractQuery.data.contract_data as unknown as ServiceContractData}
              clientSignature={clientSignature}
              printable={!contractOpen && !receiptPayment}
            />
          </CardContent>
        </Card>
      )}

      <EventContractModal
        open={contractOpen}
        onClose={() => setContractOpen(false)}
        readOnly
        printable={contractOpen && !receiptPayment}
        clientSignature={clientSignature}
        initialData={
          savedContractData ?? {
            clientName: clientMemberships[0]?.coupleTitle ?? '',
            clientAddress: event.venue,
            eventNature: event.event_type,
            eventDate: event.event_date,
            timeFrom: event.start_time ? event.start_time.slice(0, 5) : '',
            shootingVenues: event.venue,
            totalAmountDzd: String(financialSummary.agreed_price),
            depositAmountDzd:
              financialSummary.total_paid > 0
                ? String(financialSummary.total_paid)
                : '',
          }
        }
      />

      <Modal
        open={signModalOpen}
        onClose={() => setSignModalOpen(false)}
        title="Signer électroniquement le contrat"
        size="md"
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!agreedTerms || signedName.trim().length < 2) return;
            signMutation.mutate();
          }}
        >
          <div>
            <Label htmlFor="sign-full-name">Nom complet du signataire *</Label>
            <Input
              id="sign-full-name"
              required
              value={signedName}
              onChange={(e) => setSignedName(e.target.value)}
              className="mt-1.5"
            />
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-obsidian/85">
            <input
              type="checkbox"
              required
              checked={agreedTerms}
              onChange={(e) => setAgreedTerms(e.target.checked)}
              className="mt-0.5 accent-champagne"
            />
            <span>
              « Lu et approuvé » — Je confirme avoir pris connaissance de
              l’ensemble des conditions du contrat et les accepter.
            </span>
          </label>
          <div className="flex justify-end gap-3 border-t border-border-light pt-4">
            <Button variant="outline" onClick={() => setSignModalOpen(false)}>
              Annuler
            </Button>
            <Button
              type="submit"
              variant="champagne"
              disabled={!agreedTerms || signedName.trim().length < 2}
              isLoading={signMutation.isPending}
              leftIcon={<PenLine className="h-3.5 w-3.5" />}
            >
              Valider ma signature
            </Button>
          </div>
        </form>
      </Modal>

      <PaymentReceiptModal
        payment={receiptPayment}
        onClose={() => setReceiptPayment(null)}
      />
    </div>
  );
}

