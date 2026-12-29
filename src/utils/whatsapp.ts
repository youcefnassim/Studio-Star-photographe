/**
 * Normalise un numéro de téléphone (algérien ou international) et génère un lien WhatsApp pré-rempli.
 */
export function normalizeWhatsAppDigits(rawPhone: string): string {
  let normalized = rawPhone.replace(/\D/g, '');
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }
  if (normalized.startsWith('0') && normalized.length >= 9) {
    normalized = `213${normalized.slice(1)}`;
  } else if (/^2130(\d{8,9})$/.test(normalized)) {
    normalized = `213${normalized.slice(4)}`;
  }
  return normalized.length >= 8 && normalized.length <= 15 ? normalized : '';
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string {
  const normalized = normalizeWhatsAppDigits(rawPhone);
  if (!normalized) return '';
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${normalized}?text=${encoded}`;
}
