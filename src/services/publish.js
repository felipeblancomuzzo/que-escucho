// Publicar desde cualquier página: canciones y discos van a lugares distintos
import { hasBackend } from '../lib/supabase'
import { deleteRecommendation, publishAlbumRecommendation, publishRecommendation, updateRecommendation } from './db'

// modo demo (sin Supabase): lo publicado se guarda en este navegador
export const SONGS_KEY = 'qe_recs'
export const ALBUMS_KEY = 'qe_albums'

export function loadDemo(key) {
  if (hasBackend) return []
  try { return JSON.parse(localStorage.getItem(key) || '[]') } catch { return [] }
}
export function saveDemo(key, item) {
  try { localStorage.setItem(key, JSON.stringify([item, ...loadDemo(key)])) } catch { /* sin storage */ }
}

/** Publica una recomendación (canción o disco). Devuelve la tarjeta lista para mostrar. */
export async function publishAny(rec, { userId, groups }) {
  const group = groups.find((g) => g.name === rec.community)
  const common = { userId, note: rec.note, moment: rec.moment, groupId: group?.id }
  // edición de una que ya existe
  if (rec.editOf) {
    if (!hasBackend) return rec
    return updateRecommendation({
      ...common, kind: rec.kind, id: rec.editOf,
      favorite: rec.favoriteTrackId ? { trackId: rec.favoriteTrackId, title: rec.favoriteTrackTitle } : null,
    })
  }
  if (rec.kind === 'album') {
    if (!hasBackend) return rec
    return publishAlbumRecommendation({
      ...common,
      album: rec,
      favorite: rec.favoriteTrackId ? { trackId: rec.favoriteTrackId, title: rec.favoriteTrackTitle } : null,
    })
  }
  if (!hasBackend) return rec
  return publishRecommendation({ ...common, song: rec })
}

/** Borra una recomendación (en modo demo, del navegador) */
export async function removeAny(rec) {
  if (!hasBackend) {
    const key = rec.kind === 'album' ? ALBUMS_KEY : SONGS_KEY
    try { localStorage.setItem(key, JSON.stringify(loadDemo(key).filter((r) => r.id !== rec.id))) } catch { /* sin storage */ }
    return
  }
  await deleteRecommendation(rec.kind === 'album' ? 'album' : 'song', rec.id)
}

/** ¿Es tuya? (con base: por tu id; en demo: las que publicaste en este navegador) */
export const isMine = (rec, userId) => Boolean(rec) && !rec.example && (hasBackend ? Boolean(userId) && rec.userId === userId : Boolean(rec.mine))
