/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly NEXT_PUBLIC_SUPABASE_URL: string
  readonly NEXT_PUBLIC_SUPABASE_ANON_KEY: string
  /** Dirección del ERP (por defecto la de Vercel) */
  readonly VITE_ERP_URL?: string
}
