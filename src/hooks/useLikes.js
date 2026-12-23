import { useCallback, useEffect, useRef, useState } from 'react'
import { hasBackend } from '../lib/supabase'
import { fetchMyLikes, like, unlike } from '../services/db'

const DEMO_KEY = 'qe_likes'
const keyOf = (rec) => `${rec.kind === 'album' ? 'album' : 'song'}:${rec.id}`

function loadDemo() {
  try { return new Set(JSON.parse(localStorage.getItem(DEMO_KEY) || '[]')) } catch { return new Set() }
}

/**
 * Los likes de quien está usando la app: cuáles marcó y cuántos tiene cada recomendación.
 * El cambio se ve al instante; si la base falla, vuelve atrás.
 * En modo demo (sin Supabase) se guardan en este navegador.
 */
export function useLikes(userId) {
  const [liked, setLiked] = useState(() => (hasBackend ? new Set() : loadDemo()))
  const [deltas, setDeltas] = useState({}) // cuánto cambió el conteo de cada una desde que se cargó
  const pending = useRef(new Set())

  // al entrar (o cambiar de cuenta) se traen tus likes; al salir se vacían
  useEffect(() => {
    if (!hasBackend) return
    setDeltas({})
    if (!userId) { setLiked(new Set()); return }
    let cancelled = false
    fetchMyLikes(userId)
      .then(({ songs, albums }) => {
        if (!cancelled) setLiked(new Set([...songs.map((id) => `song:${id}`), ...albums.map((id) => `album:${id}`)]))
      })
      .catch((e) => console.warn('No se pudieron cargar tus likes', e))
    return () => { cancelled = true }
  }, [userId])

  const isLiked = useCallback((rec) => Boolean(rec) && liked.has(keyOf(rec)), [liked])
  const countOf = useCallback((rec) => Math.max(0, (Number(rec?.likeCount) || 0) + (deltas[keyOf(rec)] || 0)), [deltas])

  /** Da o saca el like. Devuelve el nuevo estado, o null si no se pudo. */
  const toggle = useCallback(async (rec) => {
    const key = keyOf(rec)
    if (pending.current.has(key)) return null
    const next = !liked.has(key)
    const apply = (on) => {
      setLiked((prev) => {
        const s = new Set(prev)
        if (on) s.add(key); else s.delete(key)
        if (!hasBackend) { try { localStorage.setItem(DEMO_KEY, JSON.stringify([...s])) } catch { /* sin storage */ } }
        return s
      })
      setDeltas((d) => ({ ...d, [key]: (d[key] || 0) + (on ? 1 : -1) }))
    }
    apply(next)
    if (!hasBackend) return next
    pending.current.add(key)
    try {
      const kind = rec.kind === 'album' ? 'album' : 'song'
      if (next) await like(kind, userId, rec.id)
      else await unlike(kind, userId, rec.id)
      return next
    } catch (e) {
      console.warn(e)
      apply(!next) // volvemos atrás
      return null
    } finally {
      pending.current.delete(key)
    }
  }, [liked, userId])

  return { isLiked, countOf, toggle }
}
