const DEFAULT_PRODUCTION_ORIGINS = [
  'https://studio-star-photographe.vercel.app',
];

export function getConfiguredOrigins(): string[] {
  const raw = (Deno.env.get('APP_ORIGIN') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  return raw.length > 0 ? raw : DEFAULT_PRODUCTION_ORIGINS;
}

export function isLocalOriginAllowed(): boolean {
  return Deno.env.get('ALLOW_LOCAL_CORS')?.trim().toLowerCase() === 'true';
}

export function resolveAppOrigin(requestOrigin: string | null): string {
  const configuredOrigins = getConfiguredOrigins();
  const normalizedRequestOrigin = requestOrigin?.trim().replace(/\/+$/, '') ?? '';

  if (
    normalizedRequestOrigin &&
    configuredOrigins.includes(normalizedRequestOrigin)
  ) {
    return normalizedRequestOrigin;
  }

  if (configuredOrigins.length > 0) {
    return configuredOrigins[0];
  }

  if (
    isLocalOriginAllowed() &&
    (normalizedRequestOrigin.startsWith('http://localhost:') ||
      normalizedRequestOrigin.startsWith('http://127.0.0.1:'))
  ) {
    return normalizedRequestOrigin;
  }

  return DEFAULT_PRODUCTION_ORIGINS[0];
}

export function buildCorsHeaders(requestOrigin: string | null): HeadersInit {
  const configuredOrigins = getConfiguredOrigins();
  const normalizedRequestOrigin = requestOrigin?.trim().replace(/\/+$/, '') ?? '';

  const isAllowedConfiguredOrigin =
    Boolean(normalizedRequestOrigin) &&
    configuredOrigins.includes(normalizedRequestOrigin);

  const isLocalDev =
    isLocalOriginAllowed() &&
    (normalizedRequestOrigin.startsWith('http://localhost:') ||
      normalizedRequestOrigin.startsWith('http://127.0.0.1:'));

  // Autoriser aussi localhost en dev uniquement si APP_ORIGIN contient explicitement localhost ou ALLOW_LOCAL_CORS=true
  const allowedOrigin = isAllowedConfiguredOrigin
    ? normalizedRequestOrigin
    : isLocalDev
      ? normalizedRequestOrigin
      : configuredOrigins[0] || '';

  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };

  if (allowedOrigin) {
    headers['Access-Control-Allow-Origin'] = allowedOrigin;
  }

  return headers;
}

export function jsonResponse(
  body: unknown,
  status: number,
  corsHeaders: HeadersInit,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}
