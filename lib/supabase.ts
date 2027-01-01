import { createBrowserClient } from '@supabase/ssr';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

// Null when env vars are missing, so the site falls back to demo mode.
export const supabase = isSupabaseConfigured
  ? createBrowserClient(url as string, key as string)
  : null;
