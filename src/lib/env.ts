/**
 * Build-time configuration. `EXPO_PUBLIC_*` values are inlined by the bundler,
 * so each one must be read with its full literal name.
 *
 * With no API or Supabase settings the app runs in demo mode against seeded
 * data, so designers and reviewers can use it without an account.
 */
const apiUrl = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
const forceDemo = process.env.EXPO_PUBLIC_DEMO === '1';

export const env = {
  apiUrl,
  supabaseUrl,
  supabaseKey,
  /** The web dashboard, for "Open on the web" links. */
  webUrl: (process.env.EXPO_PUBLIC_WEB_URL ?? 'https://ezrapro.com').replace(/\/+$/, ''),
  demo: forceDemo || !apiUrl || !supabaseUrl || !supabaseKey,
};
