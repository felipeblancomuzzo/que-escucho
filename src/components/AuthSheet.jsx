import { useEffect, useRef, useState } from 'react'

const WAIT = 60 // segundos que pide Supabase entre un mail y otro a la misma persona

/** Traduce los errores de Supabase a algo que se entienda */
function explain(error, what) {
  const msg = (error?.message || '').toLowerCase()
  const code = error?.code || ''
  const seconds = msg.match(/after (\d+) seconds?/)?.[1]
  if (seconds) return `Esperá ${seconds} segundos antes de pedir otro ${what}.`
  if (error?.status === 429 || code.includes('rate_limit') || msg.includes('rate limit')) {
    return 'Se mandaron demasiados mails en la última hora. Esperá un rato y probá una sola vez.'
  }
  if (code === 'otp_expired' || msg.includes('expired') || msg.includes('invalid')) {
    return 'Ese código no es válido o ya venció. Revisá el último mail o pedí uno nuevo.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) return 'No hay conexión. Revisá internet y probá de nuevo.'
  return `No se pudo mandar el ${what}. Probá de nuevo en un rato.`
}

/**
 * Panel para entrar sin contraseña: escribís tu email y te llega un mail con
 * un link (para tocar desde este dispositivo) y un código (para escribir acá, desde donde sea).
 */
export default function AuthSheet({ open, reason, onClose, onSend, onVerify }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState('email') // email | code
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cooldown, setCooldown] = useState(0)
  const inputRef = useRef(null)
  const codeRef = useRef(null)

  useEffect(() => {
    if (open) {
      setError('')
      const t = setTimeout(() => (step === 'code' ? codeRef : inputRef).current?.focus(), 450)
      return () => clearTimeout(t)
    }
  }, [open, step])

  // cuenta regresiva para poder pedir otro mail
  useEffect(() => {
    if (!cooldown) return
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [cooldown])

  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
  const codeValid = /^\d{6,10}$/.test(code)

  async function send(e) {
    e?.preventDefault()
    if (!valid || busy || cooldown) return
    setBusy(true); setError('')
    const { error: err } = await onSend(email.trim())
    setBusy(false)
    if (err) { console.warn(err); setError(explain(err, 'mail')); return }
    setStep('code'); setCode(''); setCooldown(WAIT)
  }

  async function verify(e) {
    e.preventDefault()
    if (!codeValid || busy) return
    setBusy(true); setError('')
    const { error: err } = await onVerify(email.trim(), code)
    setBusy(false)
    if (err) { console.warn(err); setError(explain(err, 'código')); return }
    setStep('email'); setCode('') // la sesión ya empezó: el panel se cierra solo
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="authTitle">
        <h2 id="authTitle">Entrá a<br />Qué escucho</h2>
        <p className="sub">{reason || 'Para recomendar, likear y seguir a otras personas.'}</p>

        {step === 'code' ? (
          <form onSubmit={verify}>
            <p className="v" style={{ marginTop: 22 }}>Te mandamos un mail a <b>{email.trim()}</b>.</p>
            <p className="v small" style={{ marginTop: 6 }}>
              Escribí el código que viene en el mail, o tocá el link desde este mismo dispositivo. Si no lo ves, fijate en spam.
            </p>
            <div className="field">
              <label htmlFor="codeIn">Código</label>
              <input
                id="codeIn" ref={codeRef} className="input code-input" inputMode="numeric" autoComplete="one-time-code"
                placeholder="123456" maxLength={10} value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </div>
            {error && <p className="v small auth-error">{error}</p>}
            <div className="actions">
              <button type="button" className="pill" onClick={() => { setStep('email'); setError('') }}>Cambiar email</button>
              <button type="submit" className="pill solid" disabled={!codeValid || busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
            </div>
            <button type="button" className="link resend" onClick={send} disabled={Boolean(cooldown) || busy}>
              {cooldown ? `Podés pedir otro mail en ${cooldown} s` : 'Mandarme otro mail'}
            </button>
          </form>
        ) : (
          <form onSubmit={send}>
            <div className="field">
              <label htmlFor="emailIn">Tu email</label>
              <input
                id="emailIn" ref={inputRef} className="input" type="email" autoComplete="email"
                placeholder="nombre@email.com" value={email} onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {error && <p className="v small auth-error">{error}</p>}
            <div className="actions">
              <button type="button" className="pill" onClick={onClose}>Cancelar</button>
              <button type="submit" className="pill solid" disabled={!valid || busy || Boolean(cooldown)}>
                {busy ? 'Enviando…' : cooldown ? `Esperá ${cooldown} s` : 'Mandarme el código'}
              </button>
            </div>
          </form>
        )}
      </aside>
    </>
  )
}
