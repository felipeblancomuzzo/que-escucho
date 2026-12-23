import { useCallback, useEffect, useState } from 'react'
import { supabase, hasBackend } from '../lib/supabase'
import { fetchProfile, updateProfile } from '../services/db'
import { ACCOUNTS_EMAIL, cleanUsername, newAccountEmail } from '../lib/accounts'

/**
 * Sesión del usuario (usuario y contraseña) y su perfil.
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
    // se entera cuando entrás o salís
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

  // entrar: con tu @usuario (o con tu email, si tu cuenta es de antes) y tu contraseña
  const signIn = useCallback(async (login, password) => {
    let email = login.trim()
    if (!email.includes('@')) {
      const { data, error } = await supabase.rpc('login_email', { p_username: cleanUsername(email) })
      if (error) return { error }
      if (!data) return { error: { code: 'invalid_credentials' } } // ese usuario no existe (no decimos cuál de los dos falló)
      email = data
    }
    return supabase.auth.signInWithPassword({ email, password })
  }, [])

  // crear cuenta: el @usuario queda guardado directo (lo hace la base al crear el perfil)
  const signUp = useCallback(async (username, password) => {
    if (!ACCOUNTS_EMAIL) return { error: { code: 'no_accounts_email' } }
    const { data: taken, error: checkError } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle()
    if (checkError) return { error: checkError }
    if (taken) return { error: { code: 'username_taken' } }
    const { data, error } = await supabase.auth.signUp({ email: newAccountEmail(), password, options: { data: { username } } })
    if (error) return { error }
    if (!data.session) return { error: { code: 'confirm_email_on' } } // Supabase está esperando que se confirme el mail
    return { data }
  }, [])

  const changePassword = useCallback((password) => supabase.auth.updateUser({ password }), [])

  const signOut = useCallback(() => supabase.auth.signOut(), [])

  const saveProfile = useCallback(async (fields) => {
    const p = await updateProfile(userId, fields)
    setProfile(p)
    return p
  }, [userId])

  return { ready, userId, email: session?.user?.email ?? null, profile, signIn, signUp, changePassword, signOut, saveProfile }
}
