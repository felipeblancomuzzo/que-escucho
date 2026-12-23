/**
 * El feed del inicio: primero lo que todavía no escuchaste, ordenado por una mezcla de
 * qué tan nuevo es, cuántos likes tiene y si es de alguien que seguís. Después, lo que ya escuchaste.
 * Además evita que salgan dos seguidas de la misma persona o del mismo artista,
 * y tiene un poco de azar para que cada visita no sea idéntica.
 */

export const HEARD_MS = 10000 // con 10 segundos de una preview, cuenta como escuchada
const DAY = 86400000
const HALF_LIFE_DAYS = 7      // cada semana, una recomendación "vale" la mitad por ser nueva

// número pseudoaleatorio estable a partir de un texto (así el orden no salta en cada render)
function hash(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) }
  return ((h >>> 0) % 10000) / 10000
}

export function scoreOf(rec, { following, now, seed }) {
  const created = rec.createdAt ? Date.parse(rec.createdAt) : now
  const ageDays = Math.max(0, (now - created) / DAY)
  const freshness = Math.pow(0.5, ageDays / HALF_LIFE_DAYS)            // 1 si es de hoy, 0.5 a la semana…
  const likes = Math.log2(1 + (Number(rec.likeCount) || 0)) * 0.2      // los likes suman, pero sin aplastar a lo nuevo
  const followed = following?.has(rec.userId) ? 0.8 : 0                 // gente que seguís, bastante más arriba
  const popular = Math.min(0.3, ((Number(rec.timesRecommended) || 1) - 1) * 0.1) // la recomendaron varias personas
  const jitter = hash(`${seed}:${rec.id}`) * 0.45                       // un poco de azar
  return freshness + likes + followed + popular + jitter
}

// ordena eligiendo siempre la mejor que no repita persona ni artista de las dos anteriores
function spread(sorted) {
  const out = []
  const rest = [...sorted]
  while (rest.length) {
    const recent = out.slice(-2)
    let pick = rest.findIndex((r) => !recent.some((p) => p.userId === r.userId || p.artist === r.artist))
    if (pick === -1) pick = 0 // si no hay otra opción, se repite
    out.push(rest.splice(pick, 1)[0])
  }
  return out
}

/**
 * @param recs       todas las recomendaciones
 * @param heard      Set con los ids que ya escuchaste
 * @param following  Set con los ids de la gente que seguís
 * @param myId       tu id (lo tuyo cuenta como escuchado)
 * @returns { list, firstHeard } firstHeard: índice donde empiezan las ya escuchadas (o -1)
 */
export function rankFeed(recs, { heard = new Set(), following = new Set(), myId = null, now = Date.now(), seed = 0 } = {}) {
  const ctx = { following, now, seed }
  const scored = recs.map((r) => ({ r, s: scoreOf(r, ctx) })).sort((a, b) => b.s - a.s).map((x) => x.r)
  const isHeard = (r) => heard.has(r.id) || (myId && r.userId === myId)
  const fresh = spread(scored.filter((r) => !isHeard(r)))
  const old = spread(scored.filter(isHeard))
  return { list: [...fresh, ...old], firstHeard: old.length && fresh.length ? fresh.length : -1 }
}
