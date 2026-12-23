import { useEffect, useRef, useState } from 'react'
import { MIN_PASSWORD, cleanUsername, explainAuthError, isValidUsername } from '../lib/accounts'
import { supabase } from '../lib/supabase'

/**
 * Panel para entrar o crear una cuenta con @usuario y contraseña.
 * Las cuentas de antes (creadas con email) entran poniendo su email en vez del usuario.
 */
export default function AuthSheet({ open, reason, onClose, onSignIn, onSignUp }) {
  const [mode, setMode] = useState('in') // in: entrar | up: crear cuenta
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [free, setFree] = useState(null) // al crear cuenta: ¿el @usuario está libre? (null: no se sabe)
  const firstRef = useRef(null)

  useEffect(() => {
    if (!open) return
    setError(''); setPassword(''); setShow(false)
    const t = setTimeout(() => firstRef.current?.focus(), 450)
    return () => clearTimeout(t)
  }, [open, mode])

  // mientras escribís el @usuario nuevo, vemos si está libre
  const username = cleanUsername(login)
  useEffect(() => {
    setFree(null)
    if (mode !== 'up' || !isValidUsername(username) || !supabase) return
    let cancelled = false
    const t = setTimeout(async () => {
      const { data, error: err } = await supabase.from('profiles').select('id').eq('username', username).maybeSingle()
      if (!cancelled && !err) setFree(!data)
    }, 350)
    return () => { cancelled = true; clearTimeout(t) }
  }, [mode, username])

  const canSubmit = mode === 'in'
    ? login.trim().length >= 3 && password.length > 0
    : isValidUsername(username) && free !== false && password.length >= MIN_PASSWORD

  async function submit(e) {
    e.preventDefault()
    if (!canSubmit || busy) return
    setBusy(true); setError('')
    const { error: err } = mode === 'in' ? await onSignIn(login, password) : await onSignUp(username, password)
    setBusy(false)
    if (err) { console.warn(err); setError(explainAuthError(err)); return }
    setLogin(''); setPassword('') // la sesión ya empezó: el panel se cierra solo
  }

  function switchMode(m) {
    setMode(m); setError('')
    if (m === 'up') setLogin(cleanUsername(login))
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <h2 id="authTitle">{mode === 'in' ? <>Entrá a<br />Qué escucho</> : <>Creá tu<br />cuenta</>}</h2>
        <p className="sub">{reason || 'Para recomendar, likear y seguir a otras personas.'}</p>

        <div className="kind-switch" role="tablist" aria-label="Entrar o crear cuenta">
          <button type="button" role="tab" aria-selected={mode === 'in'} className={mode === 'in' ? 'on' : ''} onClick={() => switchMode('in')}>Entrar</button>
          <button type="button" role="tab" aria-selected={mode === 'up'} className={mode === 'up' ? 'on' : ''} onClick={() => switchMode('up')}>Crear cuenta</button>
        </div>

        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="loginIn">{mode === 'in' ? 'Tu @usuario' : 'Elegí tu @usuario'}</label>
            <input
              id="loginIn" ref={firstRef} className="input" autoComplete="username" autoCapitalize="none" spellCheck="false"
              placeholder="tu.usuario" value={mode === 'up' ? username : login}
              onChange={(e) => setLogin(mode === 'up' ? cleanUsername(e.target.value) : e.target.value)}
            />
            {mode === 'up' && username.length > 0 && (
              <p className="v small field-hint">
                {!isValidUsername(username) ? 'De 3 a 20: letras, números, punto o guion bajo.'
                  : free === false ? 'Ese @usuario ya existe.'
                  : free ? `@${username} está libre.` : ' '}
              </p>
            )}
            {mode === 'in' && <p className="v small field-hint">Si tu cuenta es de antes, poné tu email.</p>}
          </div>

          <div className="field">
            <label htmlFor="passIn">Contraseña</label>
            <div className="pass-row">
              <input
                id="passIn" className="input" type={show ? 'text' : 'password'}
                autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                placeholder={mode === 'up' ? `Mínimo ${MIN_PASSWORD} caracteres` : ''}
                value={password} onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" className="link show-pass" onClick={() => setShow((v) => !v)}>{show ? 'Ocultar' : 'Ver'}</button>
            </div>
            {mode === 'up' && <p className="v small field-hint">Anotala: si te la olvidás, no se puede recuperar sola.</p>}
          </div>

          {error && <p className="v small auth-error">{error}</p>}

          <div className="actions">
            <button type="button" className="pill" onClick={onClose}>Cancelar</button>
            <button type="submit" className="pill solid" disabled={!canSubmit || busy}>
              {busy ? (mode === 'in' ? 'Entrando…' : 'Creando…') : mode === 'in' ? 'Entrar' : 'Crear cuenta'}
            </button>
          </div>
        </form>
      </aside>
    </>
  )
}
