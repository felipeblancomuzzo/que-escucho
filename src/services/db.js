import { supabase } from '../lib/supabase'

// Convierte una fila de la vista recommendation_cards al formato que usa la app
export function toRec(c) {
  return {
    id: c.id,
    trackId: c.track_id,
    title: c.title,
    artist: c.artist,
    album: c.album,
    genre: c.genre,
    year: c.year,
    art: c.art_url,
    thumb: c.art_url?.replace('600x600bb', '100x100bb'),
    preview: c.preview_url,
    note: c.note,
    moment: c.moment || 'Cualquier momento',
    community: c.group_name || 'General',
    groupId: c.group_id,
    userId: c.user_id,
    user: `@${c.username}`,
    avatar: c.avatar,
    likeCount: c.like_count,
    timesRecommended: c.times_recommended,
  }
}

export async function fetchRecommendations(limit = 100) {
  const { data, error } = await supabase
    .from('recommendation_cards')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data.map(toRec)
}

export async function fetchGroups() {
  const { data, error } = await supabase.from('groups').select('id, slug, name').order('name')
  if (error) throw error
  return data
}

/**
 * Publica una recomendación:
 * 1) guarda la canción (si ya estaba, no hace nada)
 * 2) si es en un grupo, te une al grupo (las reglas exigen ser miembro para publicar ahí)
 * 3) guarda la recomendación y la devuelve ya armada como tarjeta
 */
export async function publishRecommendation({ userId, song, note, moment, groupId }) {
  const { error: songError } = await supabase.from('songs').upsert(
    {
      track_id: song.trackId,
      title: song.title,
      artist: song.artist,
      album: song.album,
      genre: song.genre,
      year: song.year,
      art_url: song.art,
      preview_url: song.preview,
      duration_ms: song.durationMs,
    },
    { onConflict: 'track_id', ignoreDuplicates: true }
  )
  if (songError) throw songError

  if (groupId) {
    const { error: joinError } = await supabase
      .from('group_members')
      .upsert({ group_id: groupId, user_id: userId }, { onConflict: 'group_id,user_id', ignoreDuplicates: true })
    if (joinError) throw joinError
  }

  const { data, error } = await supabase
    .from('recommendations')
    .insert({ user_id: userId, track_id: song.trackId, note, moment: moment || null, group_id: groupId || null })
    .select('id')
    .single()
  if (error) throw error

  const { data: card, error: cardError } = await supabase
    .from('recommendation_cards')
    .select('*')
    .eq('id', data.id)
    .single()
  if (cardError) throw cardError
  return toRec(card)
}

// Registra que alguien escuchó una recomendación (para el feed que no repite, etapa 4)
export async function logPlay({ userId, recommendationId, listenedMs, completed }) {
  const { error } = await supabase.from('plays').insert({
    user_id: userId,
    recommendation_id: recommendationId,
    listened_ms: Math.round(listenedMs),
    completed,
  })
  if (error) console.warn('No se pudo registrar la escucha', error.message)
}

export async function fetchProfile(userId) {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).single()
  if (error) throw error
  return data
}

export async function updateProfile(userId, fields) {
  const { data, error } = await supabase.from('profiles').update(fields).eq('id', userId).select('*').single()
  if (error) throw error
  return data
}
