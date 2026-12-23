import { useEffect, useState } from 'react'

/**
 * "Editar · Borrar" en tus propias recomendaciones.
 * Borrar pide confirmar en el lugar (sin ventanas del navegador).
 */
export default function OwnerActions({ rec, onEdit, onDelete }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => { setConfirming(false); setBusy(false) }, [rec?.id]) // al cambiar de recomendación, se cancela

  async function remove() {
    setBusy(true)
    const ok = await onDelete(rec)
    if (ok === false) setBusy(false)
  }

  if (confirming) {
    return (
      <div className="owner-actions confirm">
        <span>¿Borrar esta recomendación?</span>
        <button className="link danger" onClick={remove} disabled={busy}>{busy ? 'Borrando…' : 'Sí, borrar'}</button>
        <button className="link" onClick={() => setConfirming(false)} disabled={busy}>No</button>
      </div>
    )
  }
  return (
    <div className="owner-actions">
      <button className="link" onClick={() => onEdit(rec)}>Editar</button>
      <span aria-hidden="true">·</span>
      <button className="link" onClick={() => setConfirming(true)}>Borrar</button>
    </div>
  )
}
