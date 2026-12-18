export interface SupabaseConfig {
  url: string;
  anonKey: string;
  configured: boolean;
}

const PLACEHOLDER_KEY = 'YOUR_SUPABASE_ANON_KEY';

function readConfig(): SupabaseConfig {
  const url =
    (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
    'https://oozcqaftxxbduifyxqpo.supabase.co';
  const anonKey =
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '';
  const configured =
    anonKey.length > 0 && anonKey !== PLACEHOLDER_KEY && /^https:\/\/.+\.supabase\.co/.test(url);
  return { url, anonKey, configured };
}

let cached: SupabaseConfig | null = null;

export function getSupabaseConfig(): SupabaseConfig {
  if (!cached) cached = readConfig();
  return cached;
}
