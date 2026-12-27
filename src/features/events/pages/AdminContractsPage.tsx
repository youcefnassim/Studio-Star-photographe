import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FileText, Printer, Send } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input, Label } from '@/components/ui/FormControls';
import { LuxurySelect, type LuxurySelectOption } from '@/components/ui/LuxurySelect';
import { ServiceContractDocument } from '@/features/events/components/ServiceContractDocument';
import {
  fetchEventContract,
  publishEventContract,
} from '@/features/events/services/contractService';
import {
  createDefaultContractData,
  type ServiceContractData,
} from '@/features/events/utils/contractDefaults';
import { fetchAdminEvents } from '@/features/events/services/adminEventsService';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { formatDateFr } from '@/utils/statusLabels';

export function AdminContractsPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [selectedEventId, setSelectedEventId] = useState<string>('manual');
  const [contract, setContract] = useState<ServiceContractData>(() =>
    createDefaultContractData(),
  );

  const eventsQuery = useQuery({
    queryKey: ['admin-events-for-contract'],
    queryFn: () => fetchAdminEvents(),
  });

  const existingContractQuery = useQuery({
    queryKey: ['admin-event-contract', selectedEventId],
    queryFn: () => fetchEventContract(selectedEventId),
    enabled: selectedEventId !== 'manual',
  });

  const publishMutation = useMutation({
    mutationFn: () => {
      const found = (eventsQuery.data ?? []).find(
        (ev) => ev.id === selectedEventId,
      );
      if (!found) {
        throw new Error('Sélectionnez un événement existant avant de publier.');
      }
      return publishEventContract({
        eventId: found.id,
        clientId: found.client_id,
        contractData: contract,
        createdBy: user?.id ?? null,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['admin-event-contract', selectedEventId],
      });
      notify({
        tone: 'success',
        title: 'Contrat publié au couple',
        description:
          'Le client peut désormais le consulter et le signer depuis son espace privé.',
      });
    },
    onError: (err) => {
      notify({
        tone: 'error',
        title: 'Publication impossible',
        description: err instanceof Error ? err.message : 'Erreur inconnue.',
      });
    },
  });

  const eventOptions = useMemo<LuxurySelectOption<string>[]>(() => {
    const base: LuxurySelectOption<string>[] = [
      { value: 'manual', label: 'Contrat vierge / Saisie libre' },
    ];
    for (const ev of eventsQuery.data ?? []) {
      base.push({
        value: ev.id,
        label: `${ev.title} (${formatDateFr(ev.event_date)})`,
      });
    }
    return base;
  }, [eventsQuery.data]);

  const handleSelectEvent = (eventId: string) => {
    setSelectedEventId(eventId);
    if (eventId === 'manual') {
      setContract(createDefaultContractData());
      return;
    }
    const found = (eventsQuery.data ?? []).find((ev) => ev.id === eventId);
    if (!found) return;
    setContract(
      createDefaultContractData({
        clientName: found.clientName,
        clientAddress: found.venue,
        eventNature: found.event_type,
        eventDate: found.event_date,
        timeFrom: found.start_time ? found.start_time.slice(0, 5) : '',
        shootingVenues: found.venue,
        totalAmountDzd: String(found.agreed_price),
      }),
    );
  };

  const updateField = <K extends keyof ServiceContractData>(
    key: K,
    value: ServiceContractData[K],
  ) => {
    setContract((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border-light pb-5 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-champagne-deep">
            Documents Officiels · PHOTOSTAR
          </p>
          <h1 className="mt-1 flex items-center gap-2.5 font-display text-3xl font-medium text-obsidian">
            <FileText className="h-6 w-6 text-champagne-deep" />
            Contrats de prestation
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedEventId !== 'manual' && (
            <Button
              variant="obsidian"
              size="sm"
              leftIcon={<Send className="h-4 w-4" />}
              isLoading={publishMutation.isPending}
              onClick={() => publishMutation.mutate()}
            >
              Publier au client
            </Button>
          )}
          <Button
            variant="champagne"
            size="sm"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Imprimer / Enregistrer PDF
          </Button>
        </div>
      </div>

      {existingContractQuery.data && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-champagne/40 bg-champagne/10 px-4 py-3 text-xs text-obsidian">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-champagne-deep" />
            <span>
              Contrat déjà publié dans l’espace client.
            </span>
          </div>
          {existingContractQuery.data.client_signed_at ? (
            <Badge tone="success">
              Signé par {existingContractQuery.data.client_signed_name} le{' '}
              {formatDateFr(existingContractQuery.data.client_signed_at)}
            </Badge>
          ) : (
            <Badge tone="warning">En attente de signature du couple</Badge>
          )}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-12">
        {/* Paramètres du contrat */}
        <Card className="h-fit min-w-0 xl:col-span-5">
          <CardHeader>
            <CardTitle>Pré-remplir le contrat</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="contract-event-select">
                Lier à un événement existant
              </Label>
              <LuxurySelect
                id="contract-event-select"
                value={selectedEventId}
                options={eventOptions}
                onChange={handleSelectEvent}
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ct-client">Le Client</Label>
                <Input
                  id="ct-client"
                  value={contract.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="ct-address">Adresse du Client</Label>
                <Input
                  id="ct-address"
                  value={contract.clientAddress}
                  onChange={(e) => updateField('clientAddress', e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ct-nature">Nature de l’événement</Label>
                <Input
                  id="ct-nature"
                  value={contract.eventNature}
                  onChange={(e) => updateField('eventNature', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="ct-date">Date de prestation</Label>
                <Input
                  id="ct-date"
                  type="date"
                  value={contract.eventDate}
                  onChange={(e) => updateField('eventDate', e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <Label htmlFor="ct-from">Horaire : De</Label>
                <Input
                  id="ct-from"
                  type="time"
                  value={contract.timeFrom}
                  onChange={(e) => updateField('timeFrom', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="min-w-0">
                <Label htmlFor="ct-to">Horaire : À</Label>
                <Input
                  id="ct-to"
                  type="time"
                  value={contract.timeTo}
                  onChange={(e) => updateField('timeTo', e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="ct-venues">Lieux de tournage / shooting</Label>
              <Input
                id="ct-venues"
                value={contract.shootingVenues}
                onChange={(e) => updateField('shootingVenues', e.target.value)}
                className="mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <Label htmlFor="ct-photos">Photos</Label>
                <Input
                  id="ct-photos"
                  value={contract.photoCount}
                  onChange={(e) => updateField('photoCount', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="min-w-0">
                <Label htmlFor="ct-video">Film (min)</Label>
                <Input
                  id="ct-video"
                  value={contract.videoMinutes}
                  onChange={(e) => updateField('videoMinutes', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <Label htmlFor="ct-weeks">Délai (sem.)</Label>
                <Input
                  id="ct-weeks"
                  value={contract.deliveryWeeks}
                  onChange={(e) => updateField('deliveryWeeks', e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="min-w-0">
                <Label htmlFor="ct-total">Montant total (DZD)</Label>
                <Input
                  id="ct-total"
                  type="number"
                  value={contract.totalAmountDzd}
                  onChange={(e) => updateField('totalAmountDzd', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="min-w-0">
                <Label htmlFor="ct-deposit">Acompte (DZD)</Label>
                <Input
                  id="ct-deposit"
                  type="number"
                  value={contract.depositAmountDzd}
                  onChange={(e) => updateField('depositAmountDzd', e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="col-span-2 min-w-0 sm:col-span-1">
                <Label htmlFor="ct-cancel">Annulation (j.)</Label>
                <Input
                  id="ct-cancel"
                  type="number"
                  value={contract.cancellationDays}
                  onChange={(e) =>
                    updateField('cancellationDays', e.target.value)
                  }
                  className="mt-1"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="ct-signed">Fait à Maghnia, le</Label>
              <Input
                id="ct-signed"
                type="date"
                value={contract.signedAtDate}
                onChange={(e) => updateField('signedAtDate', e.target.value)}
                className="mt-1"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-obsidian">
              <input
                type="checkbox"
                checked={contract.includeDrone}
                onChange={(e) => updateField('includeDrone', e.target.checked)}
                className="accent-champagne"
              />
              Inclure la prestation Drone (plans aériens)
            </label>
          </CardContent>
        </Card>

        {/* Aperçu A4 en direct */}
        <div className="min-w-0 xl:col-span-7">
          <ServiceContractDocument
            data={contract}
            clientSignature={
              existingContractQuery.data?.client_signed_at &&
              existingContractQuery.data.client_signed_name
                ? {
                    name: existingContractQuery.data.client_signed_name,
                    signedAt: existingContractQuery.data.client_signed_at,
                  }
                : null
            }
          />
        </div>
      </div>
    </div>
  );
}

