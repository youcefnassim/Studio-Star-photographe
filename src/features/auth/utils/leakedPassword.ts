/**
 * Vérification gratuite HaveIBeenPwned (k-anonymity) côté navigateur.
 * Seuls les 5 premiers caractères du hash SHA-1 quittent l'appareil ;
 * le mot de passe en clair n'est jamais transmis ni journalisé.
 * Fail-open en cas d'indisponibilité réseau pour ne pas bloquer l'utilisateur.
 */
export async function checkLeakedPasswordClient(
  password: string,
): Promise<{ breached: boolean; checked: boolean; count: number }> {
  if (
    typeof crypto === 'undefined' ||
    !crypto.subtle ||
    typeof fetch !== 'function'
  ) {
    return { breached: false, checked: false, count: 0 };
  }

  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 4000);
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
  } catch {
    return { breached: false, checked: false, count: 0 };
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

