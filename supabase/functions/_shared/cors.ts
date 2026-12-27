export function buildCorsHeaders(requestOrigin: string | null): HeadersInit {
  const configuredOrigins = (Deno.env.get('APP_ORIGIN') ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const normalizedRequestOrigin = requestOrigin?.replace(/\/+$/, '') ?? null;
  const isLocalDev =
    normalizedRequestOrigin !== null &&
    (normalizedRequestOrigin.startsWith('http://localhost:') ||
      normalizedRequestOrigin.startsWith('http://127.0.0.1:'));

  const isAllowedConfiguredOrigin =
    normalizedRequestOrigin !== null &&
    configuredOrigins.includes(normalizedRequestOrigin);

  const allowedOrigin = isAllowedConfiguredOrigin
    ? normalizedRequestOrigin!
    : isLocalDev
      ? normalizedRequestOrigin!
      : configuredOrigins[0] || '*';

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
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

