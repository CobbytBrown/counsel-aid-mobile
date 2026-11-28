// Build-time configuration. Copy `.env.example` to `.env` and fill these in.
// EXPO_PUBLIC_* values are inlined into the app bundle, so only public values belong here.

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing ${name}. Copy .env.example to .env and set it.`);
  return value.replace(/\/+$/, '');
}

export const config = {
  /** Supabase project URL — the same one the web app uses (VITE_SUPABASE_URL). */
  supabaseUrl: required('EXPO_PUBLIC_SUPABASE_URL', process.env.EXPO_PUBLIC_SUPABASE_URL),
  /** Supabase publishable/anon key (VITE_SUPABASE_PUBLISHABLE_KEY). */
  supabaseKey: required('EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  /** Origin of the deployed Counsel Aid web app, which serves /api/study-chat, /api/moot-chat, etc. */
  apiUrl: required('EXPO_PUBLIC_API_URL', process.env.EXPO_PUBLIC_API_URL),
};
