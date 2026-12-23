import { useEffect, useState } from 'react'
import Avatar from './Avatar'
import { AVATARS } from '../data/avatars'
import { MIN_PASSWORD, cleanUsername, explainAuthError } from '../lib/accounts'

const PROVISIONAL = /^user[0-9a-f]{12}$/ // el @usuario que pone la base si todavía no elegiste uno

/**
 * Perfil: elegir @usuario, nombre y avatar.
 * La primera vez (onboarding) aparece solo después de entrar.
 */
export default function ProfileSheet({ open, profile, onboarding, onClose, onSave, onSignOut, onChangePassword }) {
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0].id)
  const [status, setStatus] = useState('idle') // idle | saving | taken | error
  const [password, setPassword] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [passStatus, setPassStatus] = useState({ state: 'idle', msg: '' }) // idle | saving | done | error

  useEffect(() => {
    if (!open || !profile) return
    // el usuario provisorio ("user3f9a…") no se muestra: que elija uno
    setUsername(profile.onboarded || !PROVISIONAL.test(profile.username) ? profile.username : '')
    setPassword(''); setPassStatus({ state: 'idle', msg: '' })
    setDisplayName(profile.display_name || '')
    setAvatar(profile.avatar || AVATARS[0].id)
    setStatus('idle')
  }, [open, profile])

  const validUsername = /^[a-z0-9._]{3,20}$/.test(username)

  async function save(e) {
    e.preventDefault()
    if (!validUsername) return
    setStatus('saving')
    try {
      await onSave({ username, display_name: displayName.trim() || null, avatar, onboarded: true })
      setStatus('idle')
      onClose()
    } catch (err) {
      setStatus(err?.code === '23505' ? 'taken' : 'error') // 23505 = ese @usuario ya existe
    }
  }

  async function savePassword() {
    if (password.length < MIN_PASSWORD) return
    setPassStatus({ state: 'saving', msg: '' })
    const { error } = await onChangePassword(password)
    if (error) { console.warn(error); setPassStatus({ state: 'error', msg: explainAuthError(error) }); return }
    setPassword('')
    setPassStatus({ state: 'done', msg: 'Listo: ya podés entrar con tu contraseña.' })
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onboarding ? undefined : onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="profileTitle">
        <h2 id="profileTitle">{onboarding ? <>Elegí cómo<br />te ven</> : <>Tu<br />perfil</>}</h2>
        <p className="sub">{onboarding ? 'Tu @usuario y un disco que te represente.' : 'Cambiá tu @usuario, tu nombre o tu disco.'}</p>

        <form onSubmit={save}>
          <div className="field">
            <label>Tu disco</label>
            <div className="avatar-grid" role="radiogroup" aria-label="Avatar">
              {AVATARS.map((a) => (
                <button
                  key={a.id} type="button" role="radio" aria-checked={avatar === a.id}
                  className={`avatar-option ${avatar === a.id ? 'on' : ''}`}
                  onClick={() => setAvatar(a.id)}
                >
                  <Avatar id={a.id} size={52} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="usernameIn">@usuario</label>
            <input
              id="usernameIn" className="input" placeholder="tu.usuario" autoComplete="username"
              value={username} onChange={(e) => { setUsername(cleanUsername(e.target.value)); setStatus('idle') }}
            />
            <div className="count-ch">
              {status === 'taken' ? 'Ese usuario ya existe, probá otro' : 'Minúsculas, números, punto y guion bajo · 3 a 20'}
            </div>
          </div>

          <div className="field">
            <label htmlFor="nameIn">Nombre (opcional)</label>
            <input id="nameIn" className="input" maxLength={40} placeholder="Cómo te llamás"
              value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>

          {status === 'error' && <p className="v small" style={{ marginTop: 10 }}>No se pudo guardar. Probá de nuevo.</p>}

          <div className="actions">
            {onboarding
              ? <button type="button" className="pill" onClick={onSignOut}>Salir</button>
              : <button type="button" className="pill" onClick={onClose}>Cancelar</button>}
            <button type="submit" className="pill solid" disabled={!validUsername || status === 'saving'}>
              {status === 'saving' ? 'Guardando…' : 'Guardar'}
            </button>
          </div>

          {!onboarding && (
            <div className="field password-field">
              <label htmlFor="newPassIn">Contraseña nueva</label>
              <div className="pass-row">
                <input
                  id="newPassIn" className="input" type={showPass ? 'text' : 'password'} autoComplete="new-password"
                  placeholder={`Mínimo ${MIN_PASSWORD} caracteres`} value={password}
                  onChange={(e) => { setPassword(e.target.value); setPassStatus({ state: 'idle', msg: '' }) }}
                />
                <button type="button" className="link show-pass" onClick={() => setShowPass((v) => !v)}>{showPass ? 'Ocultar' : 'Ver'}</button>
              </div>
              {passStatus.msg && <p className="v small" style={{ marginTop: 8 }}>{passStatus.msg}</p>}
              <button
                type="button" className="pill" style={{ marginTop: 12 }} onClick={savePassword}
                disabled={password.length < MIN_PASSWORD || passStatus.state === 'saving'}
              >
                {passStatus.state === 'saving' ? 'Guardando…' : 'Cambiar contraseña'}
              </button>
            </div>
          )}

          {!onboarding && (
            <button type="button" className="link signout" onClick={onSignOut}>Cerrar sesión</button>
          )}
        </form>
      </aside>
    </>
  )
}
