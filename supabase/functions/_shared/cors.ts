export function buildCorsHeaders(requestOrigin: string | null): HeadersInit {
  const configuredOrigin = Deno.env.get('APP_ORIGIN')?.replace(/\/+$/, '');
  const isLocalDev =
    requestOrigin !== null &&
    (requestOrigin.startsWith('http://localhost:') ||
      requestOrigin.startsWith('http://127.0.0.1:'));

  const allowedOrigin =
    configuredOrigin && requestOrigin === configuredOrigin
      ? configuredOrigin
      : isLocalDev
        ? requestOrigin
        : configuredOrigin || '*';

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

