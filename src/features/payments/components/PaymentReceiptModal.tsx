import { useQuery } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import photostarLogo from '@/assets/brand/photostar-logo.jpg';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { requireSupabaseClient } from '@/lib/supabase/client';
import type { PaymentMethod, PaymentStatus } from '@/types/domain.types';
import { formatPriceDZD } from '@/utils/format';
import {
  formatDateFr,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
} from '@/utils/statusLabels';

export interface ReceiptPaymentData {
  id: string;
  amount: number;
  payment_date: string;
  method: PaymentMethod;
  reference: string | null;
  status: PaymentStatus;
  clientName: string;
  eventTitle: string;
}

interface PaymentReceiptModalProps {
  payment: ReceiptPaymentData | null;
  onClose: () => void;
}

export function PaymentReceiptModal({
  payment,
  onClose,
}: PaymentReceiptModalProps) {
  const settingsQuery = useQuery({
    queryKey: ['studio-settings'],
    queryFn: async () => {
      const supabase = requireSupabaseClient();
      const { data, error } = await supabase
        .from('studio_settings')
        .select('studio_name, contact_phone, city')
        .eq('id', true)
        .maybeSingle();
      if (error) return null;
      return data;
    },
    enabled: Boolean(payment),
    staleTime: 5 * 60_000,
  });

  if (!payment) return null;

  const studioName = settingsQuery.data?.studio_name?.trim() || 'STUDIO PHOTOSTAR';
  const studioCity =
    settingsQuery.data?.city?.trim() || 'Maghnia, Wilaya de Tlemcen, Algérie';
  const studioPhone =
    settingsQuery.data?.contact_phone?.trim() || '+213 770 352 605';
  const receiptNo = `REC-${payment.id.slice(0, 8).toUpperCase()}`;
  const statusMeta = PAYMENT_STATUS_META[payment.status];

  return (
    <Modal
      open={Boolean(payment)}
      onClose={onClose}
      title="Reçu de paiement"
      description="Document officiel imprimable ou enregistrable en PDF."
      size="lg"
    >
      <div className="space-y-5">
        <div className="flex justify-end">
          <Button
            type="button"
            variant="champagne"
            size="sm"
            leftIcon={<Printer className="h-4 w-4" />}
            onClick={() => window.print()}
          >
            Imprimer / Enregistrer PDF
          </Button>
        </div>

        <article
          id="photostar-printable-receipt"
          dir="ltr"
          className="rounded-sm border border-border-light bg-[#FDFBF7] p-5 text-obsidian sm:p-8 print:p-8"
        >
          <header className="flex flex-col items-start justify-between gap-4 border-b border-champagne/40 pb-5 sm:flex-row sm:items-center print:flex-row print:items-center">
            <div className="flex items-center gap-3.5">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full border border-champagne/60 bg-black p-0.5">
                <img
                  src={photostarLogo}
                  alt={studioName}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div>
                <h3 className="font-display text-xl font-bold tracking-wide uppercase text-obsidian">
                  {studioName}
                </h3>
                <p className="text-xs text-stone-gray">
                  {studioCity} · {studioPhone}
                </p>
              </div>
            </div>
            <div className="text-left sm:text-right print:text-right">
              <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-champagne-deep">
                Reçu de Paiement
              </p>
              <p className="font-mono text-sm font-semibold text-obsidian">
                {receiptNo}
              </p>
              <p className="text-xs text-stone-gray">
                Date : {formatDateFr(payment.payment_date)}
              </p>
            </div>
          </header>

          <div className="mt-5 grid gap-4 rounded-sm border border-border-light bg-white p-4 sm:grid-cols-2 print:grid-cols-2">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
                Reçu de
              </p>
              <p className="mt-1 font-display text-lg font-semibold text-obsidian">
                {payment.clientName}
              </p>
              <p className="mt-0.5 text-xs text-obsidian/75">
                Événement : {payment.eventTitle}
              </p>
            </div>
            <div className="sm:text-right print:text-right">
              <p className="text-[11px] font-semibold tracking-[0.12em] uppercase text-stone-gray">
                Montant réglé
              </p>
              <p className="mt-1 font-display text-3xl font-bold text-obsidian">
                {formatPriceDZD(payment.amount)}
              </p>
              <p className="mt-0.5 text-xs text-stone-gray">
                Statut : {statusMeta.label}
              </p>
            </div>
          </div>

          <div className="mt-4 grid gap-3 rounded-sm border border-border-light bg-white/70 p-4 text-xs sm:grid-cols-2 print:grid-cols-2">
            <p>
              <span className="font-semibold text-stone-gray">Mode de règlement : </span>
              <span className="font-medium text-obsidian">
                {PAYMENT_METHOD_LABELS[payment.method]}
              </span>
            </p>
            <p>
              <span className="font-semibold text-stone-gray">Référence : </span>
              <span className="font-medium text-obsidian">
                {payment.reference || '—'}
              </span>
            </p>
          </div>

          <footer className="mt-6 flex items-end justify-between border-t border-champagne/35 pt-4 text-xs text-stone-gray">
            <p>Document émis par {studioName} — {studioCity}</p>
            <p className="font-display tracking-[0.16em] uppercase text-champagne-deep">
              {studioName} · CACHET STUDIO
            </p>
          </footer>
        </article>
      </div>
    </Modal>
  );
}

