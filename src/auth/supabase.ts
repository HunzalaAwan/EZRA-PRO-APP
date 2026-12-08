/**
 * Supabase client: identity only. Every data read and write goes through the
 * FastAPI backend, which verifies the access token this client holds.
 *
 * The session lives in SQLite-backed localStorage (the current Expo Supabase
 * guide's setup), and token refresh pauses while the app is in the background.
 */
import '@/lib/storage';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { env } from '@/lib/env';

export const supabase: SupabaseClient | null = env.demo
  ? null
  : createClient(env.supabaseUrl, env.supabaseKey, {
      auth: {
        storage: globalThis.localStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        flowType: 'pkce',
      },
    });

if (supabase) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export async function accessToken(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
