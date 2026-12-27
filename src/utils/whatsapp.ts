/**
 * Normalise un numéro de téléphone (algérien ou international) et génère un lien WhatsApp pré-rempli.
 */
export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const digits = rawPhone.replace(/[^\d+]/g, '');
  let normalized = digits.replace(/^\+/, '');
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  } else if (normalized.startsWith('0') && normalized.length >= 9) {
    normalized = `213${normalized.slice(1)}`;
  }
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}

