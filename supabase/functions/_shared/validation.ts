export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const PHONE_REGEX = /^[+0-9\s().-]+$/;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export function isValidEmail(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim().toLowerCase();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

export function isValidPhone(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 32 || !PHONE_REGEX.test(trimmed)) {
    return false;
  }
  const digitCount = trimmed.replace(/\D/g, '').length;
  return digitCount >= 8 && digitCount <= 15;
}

export function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isStrongPassword(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return (
    value.length >= 10 &&
    value.length <= 128 &&
    /[a-z]/.test(value) &&
    /[A-Z]/.test(value) &&
    /[0-9]/.test(value)
  );
}

/**
 * Vérifie gratuitement si un mot de passe apparaît dans des fuites connues
 * via l'API HaveIBeenPwned k-anonymity (seuls les 5 premiers caractères du SHA-1 sont envoyés).
 * Fail-open en cas de panne ou timeout réseau afin de ne pas bloquer l'utilisateur.
 */
export async function checkLeakedPassword(
  password: string,
): Promise<{ breached: boolean; checked: boolean; count: number }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const encoded = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest('SHA-1', encoded);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();

    const prefix = hex.slice(0, 5);
    const suffix = hex.slice(5);

    const response = await fetch(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        method: 'GET',
        headers: {
          'Add-Padding': 'true',
          'User-Agent': 'Studio-Photostar-Auth-Check/1.0',
        },
        signal: controller.signal,
      },
    );

    if (!response.ok) {
      return { breached: false, checked: false, count: 0 };
    }

    const text = await response.text();
    for (const line of text.split(/\r?\n/)) {
      const [candidateSuffix, rawCount] = line.split(':');
      if (candidateSuffix?.trim().toUpperCase() === suffix) {
        const count = Number.parseInt(rawCount?.trim() ?? '0', 10);
        if (Number.isFinite(count) && count > 0) {
          return { breached: true, checked: true, count };
        }
      }
    }

    return { breached: false, checked: true, count: 0 };
  } catch (err) {
    console.warn(
      'HIBP leaked password check skipped:',
      err instanceof Error ? err.message : 'network error',
    );
    return { breached: false, checked: false, count: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

export function normalizeAlgerianWhatsAppNumber(
  rawPhone: string | null | undefined,
): string | null {
  const trimmed = rawPhone?.trim() ?? '';
  if (!trimmed) return null;
  let normalized = trimmed.replace(/\D/g, '');
  if (normalized.startsWith('00')) {
    normalized = normalized.slice(2);
  }
  if (normalized.startsWith('0') && normalized.length >= 9) {
    normalized = `213${normalized.slice(1)}`;
  } else if (/^2130(\d{8,9})$/.test(normalized)) {
    normalized = `213${normalized.slice(4)}`;
  }
  if (normalized.length < 8 || normalized.length > 15) {
    return null;
  }
  return normalized;
}

