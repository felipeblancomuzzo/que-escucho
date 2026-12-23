import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hasBackend } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { useLikes } from '../hooks/useLikes'
import { useMemberships } from '../hooks/useMemberships'
import AuthSheet from '../components/AuthSheet'
import ProfileSheet from '../components/ProfileSheet'
import Toast from '../components/Toast'

const AccountContext = createContext(null)

/**
 * Todo lo de la cuenta, compartido por todas las páginas:
 * la sesión, el panel para entrar, el panel de perfil (y el de la primera vez) y los avisos.
 */
export function AccountProvider({ children }) {
  const auth = useAuth()
  const likes = useLikes(auth.userId)
  const memberships = useMemberships(auth.userId)
  const navigate = useNavigate()
  const [authOpen, setAuthOpen] = useState(false)
  const [authReason, setAuthReason] = useState('')
  const [profileOpen, setProfileOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const onboarding = Boolean(auth.profile && !auth.profile.onboarded)
  const showToast = useCallback((message) => setToast({ message, id: Date.now() }), [])

  // la primera vez que entrás, te pide elegir @usuario y avatar
  useEffect(() => {
    if (onboarding) setProfileOpen(true)
  }, [onboarding])

  const openAuth = useCallback((reason = '') => {
    setAuthReason(reason)
    setAuthOpen(true)
  }, [])

  const openProfileEditor = useCallback(() => setProfileOpen(true), [])

  // pide entrar (y haber elegido @usuario) antes de una acción; devuelve true si ya se puede seguir
  const requireAccount = useCallback((reason) => {
    if (!hasBackend) return false
    if (!auth.userId) { openAuth(reason); return false }
    if (onboarding || !auth.profile) { setProfileOpen(true); return false }
    return true
  }, [auth.userId, auth.profile, onboarding, openAuth])

  // botón de cuenta del header: si entraste, va a tu perfil; si no, abre el panel para entrar
  const openAccount = useCallback(() => {
    if (auth.profile?.onboarded) return navigate(`/@${auth.profile.username}`)
    if (onboarding) return setProfileOpen(true)
    // entraste, pero no se pudo leer tu perfil (por ejemplo, un problema de permisos en la base)
    if (auth.userId) return showToast('No pudimos cargar tu perfil. Probá recargar la página.')
    openAuth()
  }, [auth.profile, auth.userId, onboarding, navigate, openAuth, showToast])

  const signOut = useCallback(async () => {
    await auth.signOut()
    setProfileOpen(false)
    showToast('Cerraste sesión')
  }, [auth, showToast])

  const sheetsOpen = authOpen || profileOpen

  useEffect(() => {
    if (!sheetsOpen) return
    const onEsc = (e) => {
      if (e.key !== 'Escape') return
      setAuthOpen(false)
      if (!onboarding) setProfileOpen(false)
    }
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [sheetsOpen, onboarding])

  // apenas entrás (con el código o con el link), el panel de entrar se cierra solo
  useEffect(() => { if (auth.userId) setAuthOpen(false) }, [auth.userId])

  const value = { auth, likes, memberships, onboarding, sheetsOpen, openAuth, openAccount, openProfileEditor, requireAccount, signOut, showToast }

  return (
    <AccountContext.Provider value={value}>
      {children}
      {hasBackend && (
        <>
          <AuthSheet open={authOpen} reason={authReason} onClose={() => setAuthOpen(false)} onSignIn={auth.signIn} onSignUp={auth.signUp} />
          <ProfileSheet
            open={profileOpen}
            profile={auth.profile}
            onboarding={onboarding}
            onClose={() => setProfileOpen(false)}
            onSave={auth.saveProfile}
            onChangePassword={auth.changePassword}
            onSignOut={signOut}
          />
        </>
      )}
      <Toast toast={toast} />
    </AccountContext.Provider>
  )
}

export function useAccount() {
  return useContext(AccountContext)
}
