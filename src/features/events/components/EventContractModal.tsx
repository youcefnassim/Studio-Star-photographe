import { useState } from 'react';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/FormControls';
import { Modal } from '@/components/ui/Modal';
import { ServiceContractDocument } from '@/features/events/components/ServiceContractDocument';
import {
  createDefaultContractData,
  type ServiceContractData,
} from '@/features/events/utils/contractDefaults';

interface EventContractModalProps {
  open: boolean;
  onClose: () => void;
  initialData: Partial<ServiceContractData>;
  clientSignature?: { name: string; signedAt: string } | null;
  readOnly?: boolean;
  printable?: boolean;
}

function EventContractModalContent({
  initialData,
  clientSignature,
  readOnly,
  printable,
}: {
  initialData: Partial<ServiceContractData>;
  clientSignature?: { name: string; signedAt: string } | null;
  readOnly: boolean;
  printable: boolean;
}) {
  const [contract, setContract] = useState<ServiceContractData>(() =>
    createDefaultContractData(initialData),
  );

  const updateField = <K extends keyof ServiceContractData>(
    key: K,
    value: ServiceContractData[K],
  ) => {
    setContract((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <div className="space-y-6">
        {!readOnly && (
          <div className="grid gap-3 rounded-md border border-border-light bg-ivory/80 p-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="cm-client">Client</Label>
              <Input
                id="cm-client"
                value={contract.clientName}
                onChange={(e) => updateField('clientName', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-address">Adresse du client</Label>
              <Input
                id="cm-address"
                value={contract.clientAddress}
                onChange={(e) => updateField('clientAddress', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-date">Date prestation</Label>
              <Input
                id="cm-date"
                type="date"
                value={contract.eventDate}
                onChange={(e) => updateField('eventDate', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-from">De (heure)</Label>
              <Input
                id="cm-from"
                type="time"
                value={contract.timeFrom}
                onChange={(e) => updateField('timeFrom', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-to">À (heure)</Label>
              <Input
                id="cm-to"
                type="time"
                value={contract.timeTo}
                onChange={(e) => updateField('timeTo', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-photos">Nb photos</Label>
              <Input
                id="cm-photos"
                value={contract.photoCount}
                onChange={(e) => updateField('photoCount', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-video">Durée film (min)</Label>
              <Input
                id="cm-video"
                value={contract.videoMinutes}
                onChange={(e) => updateField('videoMinutes', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-total">Montant total (DZD)</Label>
              <Input
                id="cm-total"
                type="number"
                min={0}
                value={contract.totalAmountDzd}
                onChange={(e) => updateField('totalAmountDzd', e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="cm-deposit">Acompte (DZD)</Label>
              <Input
                id="cm-deposit"
                type="number"
                min={0}
                value={contract.depositAmountDzd}
                onChange={(e) => updateField('depositAmountDzd', e.target.value)}
                className="mt-1"
              />
            </div>
            <div className="flex items-end sm:col-span-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-obsidian">
                <input
                  type="checkbox"
                  checked={contract.includeDrone}
                  onChange={(e) => updateField('includeDrone', e.target.checked)}
                  className="accent-champagne"
                />
                Inclure les prises de vue par Drone dans la vidéo finale
              </label>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button
            variant="champagne"
            size="sm"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Imprimer / Enregistrer en PDF
          </Button>
        </div>

        <ServiceContractDocument
          data={contract}
          clientSignature={clientSignature}
          printable={printable}
        />
      </div>
  );
}

export function EventContractModal({
  open,
  onClose,
  initialData,
  clientSignature,
  readOnly = false,
  printable = true,
}: EventContractModalProps) {
  const contentKey = open ? JSON.stringify(initialData) : 'closed';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Contrat de prestation de service audiovisuel"
      description="Photographie, Vidéographie & Drone — PhotoStar Maghnia"
      size="xl"
    >
      {open && (
        <EventContractModalContent
          key={contentKey}
          initialData={initialData}
          clientSignature={clientSignature}
          readOnly={readOnly}
          printable={printable}
        />
      )}
    </Modal>
  );
}
