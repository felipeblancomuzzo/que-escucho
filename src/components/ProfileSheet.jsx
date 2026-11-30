import { useEffect, useState } from 'react'
import Avatar from './Avatar'
import { AVATARS } from '../data/avatars'

// solo minúsculas, números, punto y guion bajo (igual que la regla de la base)
const cleanUsername = (v) => v.toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '').slice(0, 20)

/**
 * Perfil: elegir @usuario, nombre y avatar.
 * La primera vez (onboarding) aparece solo después de entrar.
 */
export default function ProfileSheet({ open, profile, onboarding, onClose, onSave, onSignOut }) {
  const [username, setUsername] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [avatar, setAvatar] = useState(AVATARS[0].id)
  const [status, setStatus] = useState('idle') // idle | saving | taken | error

  useEffect(() => {
    if (!open || !profile) return
    // el usuario provisorio ("user3f9a…") no se muestra: que elija uno
    setUsername(profile.onboarded ? profile.username : '')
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
            <button type="button" className="link signout" onClick={onSignOut}>Cerrar sesión</button>
          )}
        </form>
      </aside>
    </>
  )
}
