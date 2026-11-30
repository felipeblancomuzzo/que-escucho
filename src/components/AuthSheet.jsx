import { useEffect, useRef, useState } from 'react'

/** Panel para entrar: escribís tu email y te llega un link para entrar sin contraseña */
export default function AuthSheet({ open, reason, onClose, onSend }) {
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState('idle') // idle | sending | sent | error
  const inputRef = useRef(null)

  useEffect(() => {
    if (open) {
      setStatus('idle')
      const t = setTimeout(() => inputRef.current?.focus(), 450)
      return () => clearTimeout(t)
    }
  }, [open])

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  async function submit(e) {
    e.preventDefault()
    if (!valid) return
    setStatus('sending')
    const { error } = await onSend(email.trim())
    setStatus(error ? 'error' : 'sent')
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <h2 id="authTitle">Entrá a<br />Qué escucho</h2>
        <p className="sub">{reason || 'Para recomendar, likear y seguir a otras personas.'}</p>

        {status === 'sent' ? (
          <div className="field">
            <p className="v">Te mandamos un link a <b>{email.trim()}</b>.</p>
            <p className="v small" style={{ marginTop: 8 }}>
              Abrilo desde este mismo dispositivo y vas a entrar directo. Si no lo ves, fijate en spam.
            </p>
            <div className="actions">
              <button className="pill" onClick={onClose}>Listo</button>
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <div className="field">
              <label htmlFor="emailIn">Tu email</label>
              <input
                id="emailIn" ref={inputRef} className="input" type="email" autoComplete="email"
                placeholder="nombre@email.com" value={email} onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {status === 'error' && <p className="v small" style={{ marginTop: 10 }}>No se pudo mandar el link. Probá de nuevo en un rato.</p>}
            <div className="actions">
              <button type="button" className="pill" onClick={onClose}>Cancelar</button>
              <button type="submit" className="pill solid" disabled={!valid || status === 'sending'}>
                {status === 'sending' ? 'Enviando…' : 'Mandarme el link'}
              </button>
            </div>
          </form>
        )}
      </aside>
    </>
  )
}
