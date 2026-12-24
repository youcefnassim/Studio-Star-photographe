import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';

export function createSupabaseAdminClient(): SupabaseClient {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!url || !serviceKey) {
    throw new Error(
      'Variables serveur SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY manquantes.',
    );
  }

  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export async function getAuthenticatedUser(
  req: Request,
  adminClient: SupabaseClient,
): Promise<User | null> {
  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return null;
  }
  const jwt = authHeader.slice(7).trim();
  if (!jwt) return null;

  const { data, error } = await adminClient.auth.getUser(jwt);
  if (error || !data.user) {
    return null;
  }
  return data.user;
}

