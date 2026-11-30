import { createClient } from '@supabase/supabase-js'

// Las dos claves vienen de las variables de entorno (.env.local en tu compu,
// "Variables" del repo en GitHub). Son públicas: la seguridad la dan las reglas RLS de la base.
const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// Sin claves, la app funciona en modo demo (ejemplos + navegador), como antes
export const supabase = url && anonKey ? createClient(url, anonKey) : null
export const hasBackend = Boolean(supabase)
