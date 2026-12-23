import { useCallback, useEffect, useState } from 'react'
import { supabase, hasBackend } from '../lib/supabase'
import { fetchProfile, updateProfile } from '../services/db'

/**
 * Sesión del usuario (login con link al email) y su perfil.
 * Sin backend configurado devuelve todo vacío y la app sigue en modo demo.
 */
export function useAuth() {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [ready, setReady] = useState(!hasBackend)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    // se entera cuando entrás (al volver del link del email) o salís
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (!userId) { setProfile(null); return }
    let cancelled = false
    fetchProfile(userId)
      .then((p) => { if (!cancelled) setProfile(p) })
      .catch((e) => console.warn('No se pudo cargar el perfil', e.message))
    return () => { cancelled = true }
  }, [userId])

  // manda el link mágico: al tocarlo en el mail, vuelve a la app con la sesión iniciada
  const signInWithEmail = useCallback((email) => {
    return supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
    })
  }, [])

  // entrar con el código de números que viene en el mismo mail (sirve aunque abras el mail en otro dispositivo)
  const verifyCode = useCallback((email, token) => {
    return supabase.auth.verifyOtp({ email, token, type: 'email' })
  }, [])

  const signOut = useCallback(() => supabase.auth.signOut(), [])

  const saveProfile = useCallback(async (fields) => {
    const p = await updateProfile(userId, fields)
    setProfile(p)
    return p
  }, [userId])

  return { ready, userId, email: session?.user?.email ?? null, profile, signInWithEmail, verifyCode, signOut, saveProfile }
}
