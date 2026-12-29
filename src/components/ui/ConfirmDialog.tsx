import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'champagne';
  isLoading?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirmer',
  cancelLabel = 'Annuler',
  tone = 'champagne',
  isLoading = false,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="md"
      disableClose={isLoading}
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-sm border border-border-light bg-ivory p-4">
          <AlertTriangle
            className={`mt-0.5 h-5 w-5 shrink-0 ${
              tone === 'danger' ? 'text-danger' : 'text-champagne-deep'
            }`}
          />
          <p className="text-sm leading-relaxed text-obsidian/85">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="outline" size="sm" onClick={onClose} disabled={isLoading}>
            {cancelLabel}
          </Button>
          <Button
            variant={tone === 'danger' ? 'danger' : 'champagne'}
            size="sm"
            isLoading={isLoading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

