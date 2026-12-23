import { useState } from 'react'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'

/** Corazón con su número: tocás y se llena (con un pequeño estallido) */
export default function LikeButton({ rec, className = '' }) {
  const account = useAccount()
  const { likes, showToast } = account
  const [burst, setBurst] = useState(0)

  // los ejemplos no están en la base: no se les puede dar like
  if (!rec || (hasBackend && rec.example)) return null

  const on = likes.isLiked(rec)
  const count = likes.countOf(rec)

  async function click(e) {
    e.stopPropagation()
    if (hasBackend && !account.requireAccount('Para darle like necesitás una cuenta.')) return
    if (!on) setBurst((b) => b + 1)
    const result = await likes.toggle(rec)
    if (result === null) showToast('No se pudo guardar el like. Probá de nuevo.')
  }

  return (
    <button
      className={`like ${on ? 'on' : ''} ${className}`} onClick={click}
      aria-pressed={on} aria-label={on ? 'Sacar like' : 'Me gusta'}
    >
      <span className="like-heart" key={burst}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
        </svg>
        {burst > 0 && on && <span className="like-burst" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span>}
      </span>
      {count > 0 && <span className="like-count">{count}</span>}
    </button>
  )
}
