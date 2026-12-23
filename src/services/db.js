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
    createdAt: c.created_at,
  }
}

export async function fetchRecommendations(limit = 300) {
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

// Registra que alguien escuchó una recomendación (para el feed que no repite)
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
  const [songs, albums, followers, following, likes, albumLikes] = await Promise.all([
    count(supabase.from('recommendations').select('id', { count: 'exact', head: true }).eq('user_id', userId)),
    count(supabase.from('album_recommendations').select('id', { count: 'exact', head: true }).eq('user_id', userId)),
    count(supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId)),
    count(supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId)),
    count(supabase.from('likes').select('recommendation_id', { count: 'exact', head: true }).eq('user_id', userId)),
    count(supabase.from('album_likes').select('album_recommendation_id', { count: 'exact', head: true }).eq('user_id', userId)),
  ])
  return { recommendations: songs + albums, followers, following, likes: likes + albumLikes }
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
    likeCount: c.like_count ?? 0,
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
    createdAt: c.created_at,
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

export async function fetchAlbumRecommendationsByUser(userId, limit = 100) {
  const { data, error } = await supabase
    .from('album_cards')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit)
  if (error) throw error
  return data.map(toAlbumRec)
}

// ---------- Likes (etapa 4) ----------
// kind: 'song' (tabla likes) o 'album' (tabla album_likes)
const LIKE_TABLES = {
  song: { table: 'likes', column: 'recommendation_id', view: 'recommendation_cards', map: toRec },
  album: { table: 'album_likes', column: 'album_recommendation_id', view: 'album_cards', map: toAlbumRec },
}

/** Lo que te gusta a vos: ids de canciones y de discos */
export async function fetchMyLikes(userId) {
  const ids = async (kind) => {
    const { table, column } = LIKE_TABLES[kind]
    const { data, error } = await supabase.from(table).select(column).eq('user_id', userId).limit(2000)
    if (error) throw error
    return data.map((r) => r[column])
  }
  const [songs, albums] = await Promise.all([ids('song'), ids('album')])
  return { songs, albums }
}

export async function like(kind, userId, recId) {
  const { table, column } = LIKE_TABLES[kind]
  const { error } = await supabase.from(table).upsert({ user_id: userId, [column]: recId }, { onConflict: `user_id,${column}`, ignoreDuplicates: true })
  if (error) throw error
}

export async function unlike(kind, userId, recId) {
  const { table, column } = LIKE_TABLES[kind]
  const { error } = await supabase.from(table).delete().eq('user_id', userId).eq(column, recId)
  if (error) throw error
}

/** Las canciones y discos que le gustan a alguien, del like más nuevo al más viejo */
export async function fetchLikedByUser(userId, limit = 60) {
  const load = async (kind) => {
    const { table, column, view, map } = LIKE_TABLES[kind]
    const { data: rows, error } = await supabase
      .from(table).select(`${column}, created_at`).eq('user_id', userId)
      .order('created_at', { ascending: false }).limit(limit)
    if (error) throw error
    if (!rows.length) return []
    const { data: cards, error: cardsError } = await supabase.from(view).select('*').in('id', rows.map((r) => r[column]))
    if (cardsError) throw cardsError
    const byId = new Map(cards.map((c) => [c.id, map(c)]))
    // las que ya no se pueden ver (borradas, o de un grupo privado) se saltean
    return rows.filter((r) => byId.has(r[column])).map((r) => ({ ...byId.get(r[column]), likedAt: r.created_at }))
  }
  const [songs, albums] = await Promise.all([load('song'), load('album')])
  return [...songs, ...albums].sort((a, b) => (a.likedAt < b.likedAt ? 1 : -1)).slice(0, limit)
}

// ---------- Feed (etapa 5) ----------

/** Ids de lo que ya escuchaste (al menos minMs, o hasta el final) */
export async function fetchHeardIds(userId, minMs = 10000) {
  const { data, error } = await supabase
    .from('plays')
    .select('recommendation_id, listened_ms, completed')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(3000)
  if (error) throw error
  return new Set(data.filter((p) => p.completed || p.listened_ms >= minMs).map((p) => p.recommendation_id))
}

// ---------- Grupos (etapa 6) ----------

const toGroup = (g) => ({
  id: g.id,
  slug: g.slug,
  name: g.name,
  description: g.description || '',
  isPublic: g.is_public,
  createdBy: g.created_by,
  createdAt: g.created_at,
  members: g.group_members?.[0]?.count ?? 0,
  recs: (g.recommendations?.[0]?.count ?? 0) + (g.album_recommendations?.[0]?.count ?? 0),
})

/** Todos los grupos que podés ver, con cuántos miembros y recomendaciones tienen */
export async function fetchGroupsWithCounts() {
  const { data, error } = await supabase
    .from('groups')
    .select('*, group_members(count), recommendations(count), album_recommendations(count)')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data.map(toGroup)
}

export async function fetchGroupBySlug(slug) {
  const { data, error } = await supabase
    .from('groups')
    .select('*, group_members(count), recommendations(count), album_recommendations(count)')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw error
  return data && toGroup(data)
}

/** Los grupos en los que estás: { groupId: 'admin' | 'member' } */
export async function fetchMyMemberships(userId) {
  const { data, error } = await supabase.from('group_members').select('group_id, role').eq('user_id', userId)
  if (error) throw error
  return Object.fromEntries(data.map((m) => [m.group_id, m.role]))
}

export async function joinGroup(groupId, userId) {
  const { error } = await supabase
    .from('group_members')
    .upsert({ group_id: groupId, user_id: userId }, { onConflict: 'group_id,user_id', ignoreDuplicates: true })
  if (error) throw error
}

export async function leaveGroup(groupId, userId) {
  const { error } = await supabase.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId)
  if (error) throw error
}

// "Rock de los 80!" → "rock-de-los-80"
export function slugify(name) {
  return name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40)
}

/** Crea un grupo público (quien lo crea queda como admin). Si el nombre ya existe, avisa con code 23505. */
export async function createGroup({ name, description, userId }) {
  const slug = slugify(name)
  if (slug.length < 3) throw Object.assign(new Error('Nombre muy corto'), { code: 'short' })
  const { data, error } = await supabase
    .from('groups')
    .insert({ slug, name: name.trim(), description: description?.trim() || null, created_by: userId, is_public: true })
    .select('*')
    .single()
  if (error) throw error
  return toGroup({ ...data, group_members: [{ count: 1 }] })
}

export async function fetchGroupMembers(groupId) {
  const { data, error } = await supabase
    .from('group_members')
    .select('role, joined_at, profile:profiles!group_members_user_id_fkey(id, username, display_name, avatar)')
    .eq('group_id', groupId)
    .order('joined_at', { ascending: true })
    .limit(200)
  if (error) throw error
  return data.filter((m) => m.profile).map((m) => ({ ...m.profile, role: m.role }))
}

/** Lo recomendado en un grupo (canciones y discos), de lo más nuevo a lo más viejo */
export async function fetchGroupRecommendations(groupId, limit = 60) {
  const [songs, albums] = await Promise.all([
    supabase.from('recommendation_cards').select('*').eq('group_id', groupId).order('created_at', { ascending: false }).limit(limit),
    supabase.from('album_cards').select('*').eq('group_id', groupId).order('created_at', { ascending: false }).limit(limit),
  ])
  if (songs.error) throw songs.error
  if (albums.error) throw albums.error
  return [...songs.data.map(toRec), ...albums.data.map(toAlbumRec)]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, limit)
}

// ---------- Ranking (etapa 7) ----------

/** Lo más recomendado (por cuántas personas distintas), desde una fecha o de siempre */
export async function fetchRanking(kind, since = null, max = 30) {
  const fn = kind === 'album' ? 'ranking_albums' : 'ranking_songs'
  const { data, error } = await supabase.rpc(fn, { since, max_rows: max })
  if (error) throw error
  return data.map((r) => ({
    key: r.track_id || r.collection_id,
    kind,
    title: r.title,
    artist: r.artist,
    sub: kind === 'album' ? r.year : r.album,
    art: r.art_url,
    preview: r.preview_url || null,
    recommenders: Number(r.recommenders),
    likes: Number(r.likes),
    latestRec: r.latest_rec,
    latestNote: r.latest_note,
    latestUser: r.latest_user,
  }))
}

// ---------- Editar y borrar recomendaciones ----------

/** Cambia la nota, el momento, el grupo (y en los discos, el favorito). Devuelve la tarjeta actualizada. */
export async function updateRecommendation({ kind, id, userId, note, moment, groupId, favorite }) {
  if (groupId) {
    const { error: joinError } = await supabase
      .from('group_members')
      .upsert({ group_id: groupId, user_id: userId }, { onConflict: 'group_id,user_id', ignoreDuplicates: true })
    if (joinError) throw joinError
  }
  const album = kind === 'album'
  const fields = { note, moment: moment || null, group_id: groupId || null }
  if (album) {
    fields.favorite_track_id = favorite?.trackId ?? null
    fields.favorite_track_title = favorite?.title ?? null
  }
  const { error } = await supabase.from(album ? 'album_recommendations' : 'recommendations').update(fields).eq('id', id)
  if (error) throw error
  const { data: card, error: cardError } = await supabase.from(album ? 'album_cards' : 'recommendation_cards').select('*').eq('id', id).single()
  if (cardError) throw cardError
  return album ? toAlbumRec(card) : toRec(card)
}

export async function deleteRecommendation(kind, id) {
  const { error } = await supabase.from(kind === 'album' ? 'album_recommendations' : 'recommendations').delete().eq('id', id)
  if (error) throw error
}
