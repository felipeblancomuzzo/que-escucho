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

// ---------- Perfiles y seguidores (etapa 2) ----------

// Perfil por @usuario (sin la @). Devuelve null si no existe.
export async function fetchProfileByUsername(username) {
  const { data, error } = await supabase.from('profiles').select('*').eq('username', username).maybeSingle()
  if (error) throw error
  return data
}

export async function fetchRecommendationsByUser(userId, limit = 100) {
  const { data, error } = await supabase
    .from('recommendation_cards')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data.map(toRec)
}

// Cuántas recomendaciones, seguidores y seguidos tiene alguien (sin traer las filas)
export async function fetchProfileStats(userId) {
  const count = (query) => query.then(({ count: c, error }) => { if (error) throw error; return c ?? 0 })
  const [recommendations, followers, following] = await Promise.all([
    count(supabase.from('recommendations').select('id', { count: 'exact', head: true }).eq('user_id', userId)),
    count(supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId)),
    count(supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId)),
  ])
  return { recommendations, followers, following }
}

export async function isFollowing(followerId, followingId) {
  const { data, error } = await supabase
    .from('follows')
    .select('follower_id')
    .eq('follower_id', followerId)
    .eq('following_id', followingId)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function follow(followerId, followingId) {
  const { error } = await supabase.from('follows').insert({ follower_id: followerId, following_id: followingId })
  if (error && error.code !== '23505') throw error // 23505: ya lo seguías
}

export async function unfollow(followerId, followingId) {
  const { error } = await supabase.from('follows').delete().eq('follower_id', followerId).eq('following_id', followingId)
  if (error) throw error
}

// Lista de perfiles que siguen a alguien / que alguien sigue
const PROFILE_FIELDS = 'id, username, display_name, avatar'
export async function fetchFollowers(userId) {
  const { data, error } = await supabase
    .from('follows')
    .select(`profile:profiles!follows_follower_id_fkey(${PROFILE_FIELDS})`)
    .eq('following_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map((row) => row.profile).filter(Boolean)
}

export async function fetchFollowing(userId) {
  const { data, error } = await supabase
    .from('follows')
    .select(`profile:profiles!follows_following_id_fkey(${PROFILE_FIELDS})`)
    .eq('follower_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.map((row) => row.profile).filter(Boolean)
}

// IDs de la gente que sigue alguien (para el filtro "Siguiendo" del inicio)
export async function fetchFollowingIds(userId) {
  const { data, error } = await supabase.from('follows').select('following_id').eq('follower_id', userId)
  if (error) throw error
  return new Set(data.map((row) => row.following_id))
}

// ---------- Discos (etapa 3) ----------

// Fila de la vista album_cards → formato de la app
export function toAlbumRec(c) {
  return {
    id: c.id,
    kind: 'album',
    collectionId: c.collection_id,
    title: c.title,
    artist: c.artist,
    genre: c.genre,
    year: c.year,
    art: c.art_url,
    thumb: c.art_url?.replace('600x600bb', '100x100bb'),
    trackCount: c.track_count,
    favoriteTrackId: c.favorite_track_id,
    favoriteTrackTitle: c.favorite_track_title,
    note: c.note,
    moment: c.moment || 'Cualquier momento',
    community: c.group_name || 'General',
    groupId: c.group_id,
    userId: c.user_id,
    user: `@${c.username}`,
    avatar: c.avatar,
    timesRecommended: c.times_recommended,
  }
}

export async function fetchAlbumRecommendations(limit = 100) {
  const { data, error } = await supabase
    .from('album_cards')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data.map(toAlbumRec)
}

/** Igual que con las canciones: guarda el disco, te une al grupo, guarda la recomendación y la devuelve */
export async function publishAlbumRecommendation({ userId, album, note, moment, groupId, favorite }) {
  const { error: albumError } = await supabase.from('albums').upsert(
    {
      collection_id: album.collectionId,
      title: album.title,
      artist: album.artist,
      genre: album.genre,
      year: album.year,
      art_url: album.art,
      track_count: album.trackCount,
    },
    { onConflict: 'collection_id', ignoreDuplicates: true }
  )
  if (albumError) throw albumError

  if (groupId) {
    const { error: joinError } = await supabase
      .from('group_members')
      .upsert({ group_id: groupId, user_id: userId }, { onConflict: 'group_id,user_id', ignoreDuplicates: true })
    if (joinError) throw joinError
  }

  const { data, error } = await supabase
    .from('album_recommendations')
    .insert({
      user_id: userId,
      collection_id: album.collectionId,
      note,
      moment: moment || null,
      group_id: groupId || null,
      favorite_track_id: favorite?.trackId ?? null,
      favorite_track_title: favorite?.title ?? null,
    })
    .select('id')
    .single()
  if (error) throw error

  const { data: card, error: cardError } = await supabase.from('album_cards').select('*').eq('id', data.id).single()
  if (cardError) throw cardError
  return toAlbumRec(card)
}
