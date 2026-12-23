import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import Avatar from '../components/Avatar'
import FitName from '../components/FitName'
import { findAvatar } from '../data/avatars'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import {
  fetchAlbumRecommendationsByUser, fetchFollowers, fetchFollowing, fetchLikedByUser, fetchProfileByUsername,
  fetchProfileStats, fetchRecommendationsByUser, follow, isFollowing, unfollow,
} from '../services/db'

// one: cómo se dice cuando el número es 1
const TABS = [
  { id: 'recs', label: 'Recomendaciones', one: 'Recomendación', stat: 'recommendations' },
  { id: 'likes', label: 'Le gustan', own: 'Me gustan', one: 'Le gusta', ownOne: 'Me gusta', stat: 'likes' },
  { id: 'followers', label: 'Seguidores', one: 'Seguidor', stat: 'followers' },
  { id: 'following', label: 'Siguiendo', one: 'Siguiendo', stat: 'following' },
]

// La página toma el color del disco de la persona
function usePageColors(avatarId) {
  useEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--bg', '#f8f7f4')
    root.setProperty('--ink', '#1c1c1a')
    root.setProperty('--accent', findAvatar(avatarId).accent)
  }, [avatarId])
}

// tarjeta de una canción o un disco (en las recomendaciones y en "me gustan")
function RecCard({ rec, onOpen }) {
  const album = rec.kind === 'album'
  return (
    <button className={`rec-card ${album ? 'is-album' : ''}`} onClick={onOpen}>
      <span className="rc-disc"><img src={rec.art} alt="" loading="lazy" /></span>
      {album && <span className="rc-kind">Disco</span>}
      <span className="rc-title">{rec.title}</span>
      <span className="rc-artist">{rec.artist}</span>
      <span className="rc-note">“{rec.note}”</span>
    </button>
  )
}

function PersonList({ people, empty }) {
  if (!people) return <p className="profile-empty">Cargando…</p>
  if (!people.length) return <p className="profile-empty">{empty}</p>
  return (
    <ul className="people">
      {people.map((p) => (
        <li key={p.id}>
          <Link to={`/@${p.username}`} className="person">
            <Avatar id={p.avatar} size={44} />
            <span className="person-name">@{p.username}</span>
            {p.display_name && <span className="person-real">{p.display_name}</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Página de perfil (/@usuario): su disco, sus números, seguir y sus recomendaciones */
export default function ProfilePage({ username }) {
  const account = useAccount()
  const { auth, showToast } = account
  const navigate = useNavigate()

  const [status, setStatus] = useState('loading') // loading | ready | notfound | error
  const [profile, setProfile] = useState(null)
  const [stats, setStats] = useState(null)
  const [recs, setRecs] = useState(null)
  const [tab, setTab] = useState('recs')
  const [people, setPeople] = useState({ followers: null, following: null, likes: null })
  const [followed, setFollowed] = useState(false)
  const [busy, setBusy] = useState(false)

  const isOwn = Boolean(auth.profile && profile && auth.profile.id === profile.id)
  // en tu propio perfil se muestran tus datos más nuevos (por si los acabás de editar)
  const shown = isOwn ? auth.profile : profile
  usePageColors(shown?.avatar)

  // cargar el perfil, sus números y sus recomendaciones
  useEffect(() => {
    if (!hasBackend) return
    let cancelled = false
    setStatus('loading')
    setProfile(null); setStats(null); setRecs(null); setTab('recs')
    setPeople({ followers: null, following: null, likes: null })
    ;(async () => {
      try {
        const p = await fetchProfileByUsername(username)
        if (cancelled) return
        if (!p) { setStatus('notfound'); return }
        setProfile(p)
        setStatus('ready')
        const [st, songs, albums] = await Promise.all([
          fetchProfileStats(p.id), fetchRecommendationsByUser(p.id), fetchAlbumRecommendationsByUser(p.id).catch(() => []),
        ])
        if (cancelled) return
        setStats(st)
        // canciones y discos juntos, de la más nueva a la más vieja
        setRecs([...songs, ...albums].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)))
      } catch (e) {
        console.warn(e)
        if (!cancelled) setStatus('error')
      }
    })()
    return () => { cancelled = true }
  }, [username])

  // si cambiaste tu @usuario desde tu perfil, la dirección se actualiza
  useEffect(() => {
    if (isOwn && auth.profile.username !== username) navigate(`/@${auth.profile.username}`, { replace: true })
  }, [isOwn, auth.profile, username, navigate])

  // ¿ya lo seguís?
  useEffect(() => {
    if (!profile || !auth.userId || auth.userId === profile.id) { setFollowed(false); return }
    let cancelled = false
    isFollowing(auth.userId, profile.id)
      .then((v) => { if (!cancelled) setFollowed(v) })
      .catch(() => {})
    return () => { cancelled = true }
  }, [profile, auth.userId])

  // las listas de seguidores y seguidos se traen recién al abrir su pestaña
  useEffect(() => {
    if (!profile || tab === 'recs' || people[tab]) return
    let cancelled = false
    const load = { followers: fetchFollowers, following: fetchFollowing, likes: fetchLikedByUser }[tab]
    load(profile.id)
      .then((list) => { if (!cancelled) setPeople((prev) => ({ ...prev, [tab]: list })) })
      .catch((e) => { console.warn(e); if (!cancelled) setPeople((prev) => ({ ...prev, [tab]: [] })) })
    return () => { cancelled = true }
  }, [tab, profile, people])

  // abrir una canción (en el inicio, con las de quien la recomendó) o un disco (en Discos)
  function openRec(r) {
    if (r.kind === 'album') navigate(`/discos?d=${r.id}`)
    else navigate(`/?de=${r.user.replace(/^@/, '')}&r=${r.id}`)
  }

  async function toggleFollow() {
    if (!account.requireAccount('Para seguir a alguien necesitás una cuenta.')) return
    const next = !followed
    setBusy(true)
    setFollowed(next) // se ve el cambio al instante; si falla, se vuelve atrás
    setStats((s) => s && { ...s, followers: s.followers + (next ? 1 : -1) })
    try {
      if (next) await follow(auth.userId, profile.id)
      else await unfollow(auth.userId, profile.id)
      setPeople((prev) => ({ ...prev, followers: null })) // la lista se vuelve a traer actualizada
    } catch (e) {
      console.warn(e)
      setFollowed(!next)
      setStats((s) => s && { ...s, followers: s.followers + (next ? -1 : 1) })
      showToast('No se pudo. Probá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const header = (
    <Header
      showAccount={hasBackend}
      profile={auth.profile ?? null}
      signedIn={Boolean(auth.userId)}
      onAccount={account.openAccount}
    />
  )

  if (!hasBackend || status === 'notfound' || status === 'error') {
    const text = !hasBackend
      ? 'Los perfiles se activan cuando la app está conectada a la base de datos.'
      : status === 'notfound' ? `No existe @${username}.` : 'No se pudo cargar este perfil. Probá recargar la página.'
    return (
      <div className="app profile-page">
        {header}
        <div className="profile-message">
          <p>{text}</p>
          <Link to="/" className="pill">Volver al inicio</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="app profile-page">
      {header}

      {/* el disco de la persona, a medio salir por la izquierda, girando */}
      <div className="profile-disc" aria-hidden="true">
        <div className="pd-spin"><Avatar id={shown?.avatar} size="100%" /></div>
      </div>

      <main className="profile">
        <div className="profile-eyebrow">Perfil</div>
        <FitName name={shown?.username ?? username} />
        {shown?.display_name && <p className="profile-real">{shown.display_name}</p>}

        <div className="profile-actions">
          {isOwn ? (
            <>
              <button className="pill" onClick={account.openProfileEditor}>Editar perfil</button>
              <button className="link" onClick={account.signOut}>Cerrar sesión</button>
            </>
          ) : status === 'ready' && (
            <button className={`pill ${followed ? '' : 'solid'}`} onClick={toggleFollow} disabled={busy}>
              {followed ? 'Siguiendo' : 'Seguir'}
            </button>
          )}
          {recs?.length > 0 && (
            <button className="pill" onClick={() => navigate(`/?de=${shown.username}`)}>
              ▶ Escuchar {isOwn ? 'mis' : 'sus'} recomendaciones
            </button>
          )}
        </div>

        <nav className="profile-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id} role="tab" aria-selected={tab === t.id}
              className={`profile-tab ${tab === t.id ? 'on' : ''}`} onClick={() => setTab(t.id)}
            >
              <b>{stats ? stats[t.stat] : '–'}</b> {stats?.[t.stat] === 1 ? (isOwn && t.ownOne) || t.one : (isOwn && t.own) || t.label}
            </button>
          ))}
        </nav>

        {tab === 'recs' && (
          !recs ? <p className="profile-empty">Cargando…</p>
            : !recs.length ? <p className="profile-empty">{isOwn ? 'Todavía no recomendaste nada. ¡Arrancá desde el inicio!' : 'Todavía no recomendó nada.'}</p>
            : (
              <div className="rec-grid">
                {recs.map((r) => <RecCard key={`${r.kind}-${r.id}`} rec={r} onOpen={() => openRec(r)} />)}
              </div>
            )
        )}
        {tab === 'likes' && (
          !people.likes ? <p className="profile-empty">Cargando…</p>
            : !people.likes.length ? <p className="profile-empty">{isOwn ? 'Todavía no le diste like a nada. Tocá el corazón cuando algo te guste.' : 'Todavía no le dio like a nada.'}</p>
            : (
              <div className="rec-grid">
                {people.likes.map((r) => <RecCard key={`${r.kind}-${r.id}`} rec={r} onOpen={() => openRec(r)} />)}
              </div>
            )
        )}
        {tab === 'followers' && <PersonList people={people.followers} empty="Todavía no tiene seguidores." />}
        {tab === 'following' && <PersonList people={people.following} empty="Todavía no sigue a nadie." />}
      </main>
    </div>
  )
}
