import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Header from '../components/Header'
import MarkedNote from '../components/MarkedNote'
import RecommendSheet from '../components/RecommendSheet'
import LikeButton from '../components/LikeButton'
import OwnerActions from '../components/OwnerActions'
import { COMMUNITIES, SEED_ALBUMS } from '../data/seed'
import { fetchAlbumTracks, searchAlbums } from '../services/itunes'
import { fetchAlbumRecommendations, fetchGroups } from '../services/db'
import { ALBUMS_KEY, SONGS_KEY, isMine, loadDemo, publishAny, removeAny, saveDemo } from '../services/publish'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import { usePreviewPlayer } from '../hooks/usePreviewPlayer'
import { useAlbumColor } from '../hooks/useAlbumColor'
import { useNavigationInput } from '../hooks/useNavigationInput'

const ALL = 'Todos'
const QUICK = { gap: 0, settle: 0 } // cambiar de tema dentro de un disco: al toque (y anda en iPhone)

// discos de ejemplo desde iTunes (modo demo, o mientras la base no tenga discos)
async function loadExamples() {
  const found = await Promise.all(
    SEED_ALBUMS.map(async ({ query, favorite, ...s }) => {
      try {
        const [album] = await searchAlbums(query, 1)
        return album
          ? { ...album, ...s, kind: 'album', id: `seed-${album.collectionId}`, favoriteTrackTitle: favorite, example: true }
          : null
      } catch {
        return null
      }
    })
  )
  return found.filter(Boolean)
}

const norm = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s*[([].*$/, '').trim()

// el tema favorito: por id si lo hay; si no (ejemplos), por nombre
function findFavorite(rec, tracks) {
  if (!rec || !tracks?.length) return null
  if (rec.favoriteTrackId) {
    const byId = tracks.find((t) => t.trackId === rec.favoriteTrackId)
    if (byId) return byId
  }
  const want = norm(rec.favoriteTrackTitle)
  return want ? tracks.find((t) => norm(t.title) === want) || tracks.find((t) => norm(t.title).startsWith(want)) || null : null
}

const mmss = (ms) => {
  if (!ms) return ''
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Nombre del disco, gigante: en una línea si entra bien, si no en dos, siempre al ancho disponible */
function AlbumTitle({ text }) {
  const boxRef = useRef(null)
  const measureRef = useRef(null)
  const [layout, setLayout] = useState({ lines: [text], size: 90 })

  useLayoutEffect(() => {
    const box = boxRef.current, probe = measureRef.current
    if (!box || !probe) return
    const widthAt100 = (t) => { probe.textContent = t; return probe.getBoundingClientRect().width || 1 }
    function fit() {
      const w = box.clientWidth
      const max = Math.min(170, window.innerHeight * (window.innerWidth < 760 ? 0.12 : 0.2))
      let lines = [text]
      let size = (100 * w) / widthAt100(text)
      const words = text.split(' ')
      if (size < max * 0.6 && words.length > 1) {
        // lo partimos por el espacio que deja las dos líneas más parejas
        let best = null
        for (let i = 1; i < words.length; i++) {
          const pair = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
          const [w1, w2] = pair.map(widthAt100)
          const s = Math.min((100 * w) / w1, (100 * w * 0.86) / w2) // el de abajo, corrido a la derecha
          if (!best || s > best.size) best = { lines: pair, size: s }
        }
        if (best.size > size) ({ lines, size } = best)
      }
      setLayout({ lines, size: Math.max(26, Math.min(max, Math.floor(size * 0.98))) })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    document.fonts?.ready.then(fit)
    return () => ro.disconnect()
  }, [text])

  return (
    <h1 className={`album-title ${layout.lines.length > 1 ? 'two' : ''}`} ref={boxRef} aria-label={text}>
      <span className="at-probe" ref={measureRef} aria-hidden="true" />
      {layout.lines.map((l, i) => (
        <span key={`${text}-${i}`} className="at-line" style={{ fontSize: layout.size, animationDelay: `${i * 90}ms` }} aria-hidden="true">{l}</span>
      ))}
    </h1>
  )
}

const PlayIcon = () => <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
const PauseIcon = () => <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>
const Arrow = ({ dir }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={dir === 'prev' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/**
 * Discos (/discos): recomendaciones de discos enteros.
 * A la izquierda, el disco a medio salir de la pantalla, girando mientras suena;
 * a la derecha, el nombre, la nota y la lista de temas: tocás uno y suena su preview.
 */
export default function DiscosPage() {
  const [albums, setAlbums] = useState(() => loadDemo(ALBUMS_KEY))
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [groups, setGroups] = useState([])
  const [filter, setFilter] = useState(ALL)
  const [index, setIndex] = useState(0)
  const [tracksById, setTracksById] = useState({}) // temas de cada disco, ya pedidos a iTunes
  const [trackId, setTrackId] = useState(null)     // el tema que está sonando (o pausado)
  const [sheetOpen, setSheetOpen] = useState(false)

  const account = useAccount()
  const { auth, showToast } = account
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const discRef = useRef(null)
  const unlockedRef = useRef(false)

  const communities = useMemo(() => (hasBackend && groups.length ? groups.map((g) => g.name) : COMMUNITIES), [groups])
  const list = useMemo(() => (filter === ALL ? albums : albums.filter((a) => a.community === filter)), [albums, filter])
  const current = list[index]
  const tracks = current ? tracksById[current.collectionId] : null
  const favorite = useMemo(() => findFavorite(current, tracks), [current, tracks])
  const playable = useMemo(() => (tracks || []).filter((t) => t.preview), [tracks])

  useAlbumColor(current?.art)

  // al terminar una preview, sigue el próximo tema del disco (al final del disco, se detiene)
  const advanceRef = useRef(() => {})
  const player = usePreviewPlayer(() => advanceRef.current())

  const playTrack = useCallback((t, opts = QUICK) => {
    if (!t?.preview) return
    unlockedRef.current = true
    setTrackId(t.trackId)
    player.changeTrack(t.preview, () => true, opts).then((ok) => {
      if (ok === false) showToast('No se pudo reproducir esta preview')
    })
  }, [player, showToast])

  useEffect(() => {
    advanceRef.current = () => {
      const i = playable.findIndex((t) => t.trackId === trackId)
      if (i >= 0 && i < playable.length - 1) playTrack(playable[i + 1])
    }
  })

  // cargar los discos recomendados (de la base; si no hay, los de ejemplo)
  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        if (hasBackend) {
          const [dbGroups, dbAlbums] = await Promise.all([fetchGroups(), fetchAlbumRecommendations()])
          if (cancelled) return
          setGroups(dbGroups)
          if (dbAlbums.length) { setAlbums(dbAlbums); setStatus('ready'); return }
        }
        const examples = await loadExamples()
        if (cancelled) return
        setAlbums((prev) => [...prev, ...examples])
        setStatus(examples.length || loadDemo(ALBUMS_KEY).length ? 'ready' : 'error')
      } catch (e) {
        console.warn('No se pudieron cargar los discos', e)
        const examples = await loadExamples()
        if (cancelled) return
        setAlbums(examples)
        setStatus(examples.length ? 'ready' : 'error')
      }
    })()
    return () => { cancelled = true }
  }, [])

  // los temas del disco actual (y del siguiente, para que al pasar ya estén)
  useEffect(() => {
    const wanted = [current, list[(index + 1) % (list.length || 1)]].filter(Boolean)
    for (const a of wanted) {
      if (tracksById[a.collectionId]) continue
      fetchAlbumTracks(a.collectionId)
        .then((t) => setTracksById((m) => ({ ...m, [a.collectionId]: t })))
        .catch(() => setTracksById((m) => ({ ...m, [a.collectionId]: [] })))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.collectionId, list])

  // al cambiar de disco: si venía sonando, arranca el nuevo por su tema favorito (o el primero)
  const wasPlayingRef = useRef(false)
  useEffect(() => { wasPlayingRef.current = player.isPlaying }, [player.isPlaying])
  const pendingStartRef = useRef(false)
  useEffect(() => {
    if (!current) return
    pendingStartRef.current = wasPlayingRef.current
    setTrackId(null)
    player.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])
  useEffect(() => {
    if (!pendingStartRef.current || !tracks) return
    pendingStartRef.current = false
    playTrack(favorite?.preview ? favorite : playable[0], {})
  }, [tracks, favorite, playable, playTrack])

  // /discos?d=<id>: abre directo ese disco (por ejemplo, desde un perfil)
  const wantedId = searchParams.get('d')
  useEffect(() => {
    if (!wantedId || !albums.length) return
    const i = albums.findIndex((a) => String(a.id) === wantedId)
    if (i < 0 && status !== 'ready') return // todavía cargando
    if (i >= 0) { setFilter(ALL); setIndex(i) }
    setSearchParams({}, { replace: true })
  }, [wantedId, albums, status, setSearchParams])

  const nextAlbum = useCallback(() => setIndex((i) => (list.length ? (i + 1) % list.length : 0)), [list.length])
  const prevAlbum = useCallback(() => setIndex((i) => (list.length ? (i - 1 + list.length) % list.length : 0)), [list.length])

  // play/pausa general: retoma el tema elegido, o arranca por el favorito
  function toggle() {
    if (player.isPlaying) { player.pause(); return }
    if (trackId) { unlockedRef.current = true; player.play(); return }
    playTrack(favorite?.preview ? favorite : playable[0])
  }

  function clickTrack(t) {
    if (t.trackId === trackId) { player.isPlaying ? player.pause() : player.play(); return }
    playTrack(t)
  }

  const anySheetOpen = sheetOpen || account.sheetsOpen
  useNavigationInput({ stageRef: discRef, enabled: !anySheetOpen && list.length > 0, onNext: nextAlbum, onPrev: prevAlbum, onToggle: toggle, wheel: false })

  useEffect(() => {
    if (anySheetOpen && player.isPlaying) player.pause()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anySheetOpen])

  useEffect(() => {
    if (!sheetOpen) return
    const onEsc = (e) => e.key === 'Escape' && setSheetOpen(false)
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [sheetOpen])

  function changeFilter(c) {
    const items = c === ALL ? albums : albums.filter((a) => a.community === c)
    if (!items.length) return showToast('Todavía no hay discos recomendados acá')
    setFilter(c)
    setIndex(0)
  }

  function openSheet() {
    if (hasBackend && !account.requireAccount('Para recomendar un disco necesitás una cuenta.')) return
    setSheetOpen(true)
  }

  const [editing, setEditing] = useState(null)
  function startEdit(rec) {
    setEditing(rec)
    setSheetOpen(true)
  }

  async function removeRec(rec) {
    try {
      await removeAny(rec)
    } catch (e) {
      console.warn(e)
      showToast('No se pudo borrar. Probá de nuevo.')
      return false
    }
    player.pause()
    setAlbums((prev) => prev.filter((a) => a.id !== rec.id))
    setIndex((i) => Math.max(0, Math.min(i, list.length - 2)))
    showToast('Disco borrado')
    return true
  }

  async function publish(rec) {
    let published
    try {
      published = await publishAny(rec, { userId: auth.userId, groups })
    } catch (e) {
      console.warn(e)
      showToast('No se pudo publicar. Probá de nuevo.')
      return false
    }
    setSheetOpen(false)
    // edición: se reemplaza en el lugar
    if (rec.editOf) {
      if (!hasBackend) {
        const all = loadDemo(ALBUMS_KEY).map((a) => (a.id === rec.editOf ? { ...a, ...published } : a))
        try { localStorage.setItem(ALBUMS_KEY, JSON.stringify(all)) } catch { /* sin storage */ }
      }
      setAlbums((prev) => prev.map((a) => (a.id === rec.editOf ? { ...a, ...published, mine: a.mine } : a)))
      setEditing(null)
      account.memberships.refresh()
      showToast('Cambios guardados')
      return true
    }
    // una canción suelta: va al inicio, donde aparece primero
    if (rec.kind !== 'album') {
      if (!hasBackend) saveDemo(SONGS_KEY, published)
      showToast('Recomendación publicada')
      navigate('/')
      return true
    }
    if (!hasBackend) saveDemo(ALBUMS_KEY, published)
    account.memberships.refresh() // al publicar en un grupo, quedás como miembro
    setAlbums((prev) => [published, ...prev.filter((a) => !(hasBackend && a.example))])
    setFilter(ALL)
    setIndex(0)
    showToast('Disco recomendado')
    return true
  }

  const playingNow = player.isPlaying
  const userLink = current && (hasBackend && !current.example
    ? <Link className="user-link" to={`/${current.user}`}>{current.user}</Link>
    : current.user)

  return (
    <div className="app discos-page">
      <Header
        filters={[ALL, ...communities]}
        filter={filter}
        onFilter={changeFilter}
        onRecommend={openSheet}
        showAccount={hasBackend}
        profile={auth.profile ?? null}
        signedIn={Boolean(auth.userId)}
        onAccount={account.openAccount}
      />

      {/* el disco: media vuelta afuera de la pantalla, girando mientras suena */}
      <div className="album-disc" ref={discRef} onClick={toggle} role="button" aria-label={playingNow ? 'Pausar' : 'Escuchar el disco'}>
        {current && (
          <div className="ad-enter" key={current.id}>
            <div className={`ad-spin ${playingNow ? 'on' : ''}`}>
              <img src={current.art} alt="" draggable="false" />
              <span className="ad-grooves" />
              <span className="ad-hub" />
            </div>
          </div>
        )}
      </div>

      <main className="album-main">
        {!current ? (
          <p className="album-empty">{status === 'error' ? 'No pude conectarme al catálogo. Revisá la conexión y recargá.' : 'Cargando discos…'}</p>
        ) : (
          <div className="album-body" key={current.id}>
            <div className="album-eyebrow">
              <span>Disco</span>
              {current.year && <span>{current.year}</span>}
              {current.genre && <span>{current.genre}</span>}
              {tracks?.length > 0 && <span>{tracks.length} temas</span>}
            </div>

            <AlbumTitle text={current.title} />
            <div className="album-artist">{current.artist}</div>

            <div className="album-why">
              <div className="k">Por qué lo recomienda {userLink}</div>
              <div className="v"><MarkedNote note={current.note} /></div>
              <div className="v small">{[current.moment, current.community !== 'General' && current.community].filter(Boolean).join(' · ')}</div>
              {isMine(current, auth.userId) && <OwnerActions rec={current} onEdit={startEdit} onDelete={removeRec} />}
            </div>

            <div className="album-controls">
              <div className="album-play">
                <button className="pill solid" onClick={toggle} disabled={!playable.length}>
                  {playingNow ? <><PauseIcon /> Pausa</> : <><PlayIcon /> {trackId ? 'Seguir' : favorite?.preview ? 'Escuchar su favorita' : 'Escuchar el disco'}</>}
                </button>
                <LikeButton rec={current} />
              </div>
              <div className="album-nav">
                <button className="round" onClick={prevAlbum} aria-label="Disco anterior"><Arrow dir="prev" /></button>
                <span className="count">{String(index + 1).padStart(2, '0')} / {String(list.length).padStart(2, '0')}</span>
                <button className="round" onClick={nextAlbum} aria-label="Disco siguiente"><Arrow dir="next" /></button>
              </div>
            </div>

            <ol className="tracklist">
              {!tracks && <li className="tl-status">Cargando temas…</li>}
              {tracks && !tracks.length && <li className="tl-status">No encontré los temas de este disco.</li>}
              {tracks?.map((t, i) => {
                const active = t.trackId === trackId
                const fav = favorite?.trackId === t.trackId
                return (
                  <li key={t.trackId}>
                    <button
                      className={`track ${active ? 'on' : ''} ${fav ? 'fav' : ''}`}
                      onClick={() => clickTrack(t)} disabled={!t.preview}
                      title={t.preview ? undefined : 'Este tema no tiene preview'}
                    >
                      <span className="tr-n">
                        {active && playingNow ? <span className="eq" aria-label="Sonando"><i /><i /><i /></span> : String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="tr-t">
                        {t.title}
                        {fav && <span className="tr-fav">La favorita de {current.user}</span>}
                      </span>
                      <span className="tr-d">{mmss(t.durationMs)}</span>
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </main>

      <RecommendSheet
        open={sheetOpen} initialKind="album" communities={communities} editing={editing}
        onClose={() => { setSheetOpen(false); setEditing(null) }} onPublish={publish}
      />
    </div>
  )
}
