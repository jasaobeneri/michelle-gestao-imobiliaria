import { createClient, SupabaseClient } from '@supabase/supabase-js';

let supabaseInstance: SupabaseClient | null = null;

// ─── Correção: singleton lazy — nunca executado no momento do import ────────
// A versão anterior exportava `export const supabase = getSupabase()` de forma
// eager, o que causava avaliação antes de process.env estar disponível no SSR.
export const getSupabase = (): SupabaseClient | null => {
  if (typeof window === 'undefined') return null; // guard SSR

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return null;

  if (!supabaseInstance) {
    supabaseInstance = createClient(url, key);
  }
  return supabaseInstance;
};
