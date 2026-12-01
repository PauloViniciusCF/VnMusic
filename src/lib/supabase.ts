import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

/** Nome do bucket público onde ficam os áudios e as capas. */
export const SUPABASE_BUCKET =
  (import.meta.env.VITE_SUPABASE_BUCKET ?? 'musicas').trim() || 'musicas';

/**
 * A app funciona sem Supabase (modo 100% local). Basta preencher as variáveis
 * de ambiente para ativar a sincronização na nuvem.
 */
export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: { 'x-application-name': 'vnmusic' },
      },
    })
  : null;
