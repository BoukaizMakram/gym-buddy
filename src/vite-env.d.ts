/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_OPENAI_API_KEY: string;
  readonly VITE_REVENUECAT_API_KEY: string;
  readonly VITE_APP_NAME: string;
  readonly VITE_TRIAL_DAYS: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
