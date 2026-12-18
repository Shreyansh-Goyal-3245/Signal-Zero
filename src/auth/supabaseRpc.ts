import { getSupabaseConfig } from './supabaseConfig';

export class SupabaseRpcError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = 'SupabaseRpcError';
  }
}

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super('Planet Games account sync is not configured (missing VITE_SUPABASE_ANON_KEY).');
    this.name = 'SupabaseNotConfiguredError';
  }
}

export async function supabaseRpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const config = getSupabaseConfig();
  if (!config.configured) throw new SupabaseNotConfiguredError();

  const res = await fetch(`${config.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: {
      apikey: config.anonKey,
      Authorization: `Bearer ${config.anonKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });

  if (!res.ok) {
    let payload: any = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    const message =
      payload?.message || payload?.hint || `Request failed (${res.status})`;
    throw new SupabaseRpcError(message, payload?.code);
  }

  return (await res.json()) as T;
}
