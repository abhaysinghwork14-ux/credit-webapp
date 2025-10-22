// Supabase client initializer using ESM from CDN
// Exports: initSupabaseFromEnv()
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

export function initSupabaseFromEnv() {
  const ENV = window.ENV || {};
  const url = ENV.SUPABASE_URL;
  const key = ENV.SUPABASE_ANON_KEY;

  if (!url || !key) {
    return { supabase: null, error: 'Missing SUPABASE_URL or SUPABASE_ANON_KEY in env.local.js' };
  }
  try {
    const supabase = createClient(url, key);
    return { supabase, error: null };
  } catch (e) {
    return { supabase: null, error: e?.message || 'Failed to initialize Supabase client' };
  }
}
