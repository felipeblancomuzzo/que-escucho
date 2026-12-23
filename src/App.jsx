import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Header from './components/Header'
import VinylCarousel from './components/VinylCarousel'
import Controls from './components/Controls'
import SongTitle from './components/SongTitle'
import RecommendationInfo from './components/RecommendationInfo'
import RecommendSheet from './components/RecommendSheet'
import LikeButton from './components/LikeButton'
import { COMMUNITIES, SEED } from './data/seed'
import { searchSongs } from './services/itunes'
import { hasBackend } from './lib/supabase'
import {
  fetchFollowingIds, fetchGroups, fetchProfileByUsername, fetchRecommendations, fetchRecommendationsByUser, logPlay,
} from './services/db'
import { ALBUMS_KEY, publishAny, saveDemo } from './services/publish'
import { useAccount } from './context/AccountContext'
import { usePreviewPlayer } from './hooks/usePreviewPlayer'
import { useAlbumColor } from './hooks/useAlbumColor'
import { useNavigationInput } from './hooks/useNavigationInput'
import { useParallax } from './hooks/useParallax'

const STORAGE_KEY = 'qe_recs' // el mismo que SONGS_KEY de services/publish
const FOLLOWING = 'Siguiendo'
const SEEN_KEY = 'qe_seen'

// modo demo (sin Supabase): recomendaciones propias guardadas en este navegador
function loadSaved() {
  if (hasBackend) return []
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
}

// sin cuenta: lo escuchado se guarda en el navegador (para el feed que no repite, etapa 4)
function rememberSeen(id) {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]').filter((x) => x !== id)
    localStorage.setItem(SEEN_KEY, JSON.stringify([id, ...seen].slice(0, 500)))
  } catch { /* sin storage */ }
}

// trae las recomendaciones de ejemplo desde iTunes (modo demo, o mientras la base esté vacía)
async function loadExamples() {
  const found = await Promise.all(
    SEED.map(async (s) => {
      try {
        const [song] = await searchSongs(s.query, 1)
        return song ? { ...song, ...s, id: `seed-${song.trackId}`, example: true } : null
      } catch {
        return null
      }
    })
  )
  return found.filter(Boolean)
}

export default function App() {
  const [recs, setRecs] = useState(loadSaved)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [filter, setFilter] = useState('Todas')
  const [index, setIndex] = useState(0)
  const [unlocked, setUnlocked] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [groups, setGroups] = useState([])          // grupos de la base (con backend)
  const [followingIds, setFollowingIds] = useState(() => new Set())
  const [userRecs, setUserRecs] = useState(null)    // recomendaciones de una persona (?de=usuario)

  const account = useAccount()
  const { auth, onboarding, showToast } = account
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const deUser = searchParams.get('de')             // "?de=felipe": escuchar las recomendaciones de felipe
  const startAt = searchParams.get('r')             // "&r=<id>": empezar por esa recomendación

  // nombres de las comunidades: de la base si hay backend; si no, los de ejemplo
  const communities = useMemo(() => (hasBackend && groups.length ? groups.map((g) => g.name) : COMMUNITIES), [groups])
  // filtros del header: "Siguiendo" solo si entraste; con "?de=" se suma un filtro de esa persona
  const filters = useMemo(() => {
    const base = ['Todas', ...(auth.userId ? [FOLLOWING] : []), ...communities]
    return deUser ? [`@${deUser}`, ...base] : base
  }, [auth.userId, communities, deUser])

  const stageRef = useRef(null)
  const appRef = useRef(null)
  const unlockedRef = useRef(false)    // el navegador exige un primer toque para reproducir con sonido
  const userPausedRef = useRef(false)

  const list = useMemo(() => {
    if (deUser) return userRecs ?? []
    if (filter === 'Todas') return recs
    if (filter === FOLLOWING) return recs.filter((r) => followingIds.has(r.userId))
    return recs.filter((r) => r.community === filter)
  }, [recs, filter, followingIds, deUser, userRecs])
  const current = list[index]

  // datos para las anotaciones sobre el disco
  const notes = useMemo(() => {
    if (!current) return []
    const count = recs.filter((r) => r.trackId === current.trackId).length
    const shorten = (t) => (t && t.length > 26 ? `${t.slice(0, 25)}…` : t)
    return [
      current.year && { label: 'Año', value: current.year },
      current.album && { label: 'Álbum', value: shorten(current.album) },
      current.genre && { label: 'Género', value: current.genre },
      { label: 'Recomendada por', value: (current.timesRecommended ?? count) === 1 ? '1 persona' : `${current.timesRecommended ?? count} personas` },
    ].filter(Boolean)
  }, [current, recs])

  const next = useCallback(() => setIndex((i) => (list.length ? (i + 1) % list.length : 0)), [list.length])
  const prev = useCallback(() => setIndex((i) => (list.length ? (i - 1 + list.length) % list.length : 0)), [list.length])

  const completedRef = useRef(false)
  // cuando termina la preview: la marcamos como completa y pasa sola a la siguiente
  const player = usePreviewPlayer(() => { completedRef.current = true; next() })
  useAlbumColor(current?.art)
  useParallax(stageRef) // solo el escenario de los discos usa --mx/--my

  // cargar las recomendaciones: de la base si hay backend (y si está vacía, los ejemplos)
  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        if (hasBackend) {
          const [dbGroups, dbRecs] = await Promise.all([fetchGroups(), fetchRecommendations()])
          if (cancelled) return
          setGroups(dbGroups)
          if (dbRecs.length) {
            setRecs(dbRecs)
            setStatus('ready')
            return
          }
        }
        const examples = await loadExamples()
        if (cancelled) return
        setRecs((prev) => [...prev, ...examples])
        setStatus(examples.length || loadSaved().length ? 'ready' : 'error')
      } catch (e) {
        console.warn('No se pudieron cargar las recomendaciones', e)
        // si la base falla, mostramos los ejemplos para que la página no quede vacía
        const examples = await loadExamples()
        if (cancelled) return
        setRecs(examples)
        setStatus(examples.length ? 'ready' : 'error')
      }
    }
    load()
    return () => { cancelled = true }
  }, [])

  // modo demo: guardar las recomendaciones propias en el navegador
  useEffect(() => {
    if (hasBackend) return
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recs.filter((r) => r.mine))) } catch { /* sin storage */ }
  }, [recs])

  // a quién seguís (para el filtro "Siguiendo")
  useEffect(() => {
    if (!hasBackend || !auth.userId) { setFollowingIds(new Set()); return }
    let cancelled = false
    fetchFollowingIds(auth.userId)
      .then((ids) => { if (!cancelled) setFollowingIds(ids) })
      .catch((e) => console.warn('No se pudo cargar a quién seguís', e))
    return () => { cancelled = true }
  }, [auth.userId])

  // "?de=usuario": traer las recomendaciones de esa persona (y empezar por "&r=" si viene)
  useEffect(() => {
    if (!deUser) { setUserRecs(null); return }
    if (!hasBackend) { setSearchParams({}, { replace: true }); return }
    let cancelled = false
    setUserRecs(null)
    ;(async () => {
      try {
        const person = await fetchProfileByUsername(deUser)
        const items = person ? await fetchRecommendationsByUser(person.id) : []
        if (cancelled) return
        if (!items.length) {
          showToast(person ? `@${deUser} todavía no recomendó nada` : `No existe @${deUser}`)
          setSearchParams({}, { replace: true })
          return
        }
        setUserRecs(items)
        const i = startAt ? items.findIndex((r) => r.id === startAt) : 0
        setIndex(Math.max(0, i))
      } catch (e) {
        console.warn(e)
        if (!cancelled) setSearchParams({}, { replace: true })
      }
    })()
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deUser])

  // registrar cada escucha al dejar una canción (cuánto se escuchó y si llegó al final)
  const userIdRef = useRef(null)
  useEffect(() => { userIdRef.current = auth.userId }, [auth.userId])
  useEffect(() => {
    if (!current) return
    const rec = current
    completedRef.current = false
    return () => {
      const listenedMs = player.getPosition()
      const completed = completedRef.current
      if (!unlockedRef.current || (listenedMs < 1000 && !completed)) return
      if (rec.example || !hasBackend) { rememberSeen(rec.id); return }
      if (userIdRef.current) logPlay({ userId: userIdRef.current, recommendationId: rec.id, listenedMs, completed })
      else rememberSeen(rec.id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])

  // cada vez que cambia la canción del medio: cambiar el audio (y reproducir si corresponde)
  useEffect(() => {
    if (!current) return
    userPausedRef.current = false
    player.changeTrack(current.preview, () => unlockedRef.current && !userPausedRef.current).then((ok) => {
      if (ok === false) showToast('No se pudo reproducir esta preview')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])

  function unlock() {
    if (unlockedRef.current) return
    unlockedRef.current = true
    setUnlocked(true)
  }

  async function start() {
    unlock()
    userPausedRef.current = false
    if (!(await player.play())) showToast('No se pudo reproducir esta preview')
  }

  function toggle() {
    if (!unlockedRef.current) return start()
    if (player.isPlaying) {
      userPausedRef.current = true
      player.pause()
    } else {
      start()
    }
  }

  const goNext = () => { unlock(); next() }
  const goPrev = () => { unlock(); prev() }

  const anySheetOpen = sheetOpen || account.sheetsOpen
  useNavigationInput({ stageRef, enabled: !anySheetOpen && list.length > 0, onNext: goNext, onPrev: goPrev, onToggle: toggle })

  useEffect(() => {
    if (!sheetOpen) return
    const onEsc = (e) => e.key === 'Escape' && setSheetOpen(false)
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [sheetOpen])

  function pauseForSheet() {
    if (player.isPlaying) {
      userPausedRef.current = true
      player.pause()
    }
  }

  // si se abre el panel para entrar o el de perfil, pausamos la música
  useEffect(() => {
    if (account.sheetsOpen) pauseForSheet()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.sheetsOpen])

  function changeFilter(c) {
    if (deUser && c === `@${deUser}`) return
    let items
    if (c === 'Todas') items = recs
    else if (c === FOLLOWING) items = recs.filter((r) => followingIds.has(r.userId))
    else items = recs.filter((r) => r.community === c)
    if (!items.length) {
      return showToast(c === FOLLOWING ? 'Todavía no seguís a nadie que haya recomendado algo' : 'Todavía no hay recomendaciones acá')
    }
    if (deUser) setSearchParams({})
    setFilter(c)
    setIndex(0)
  }

  function openSheet() {
    // con backend, para recomendar hay que entrar (y haber elegido @usuario)
    if (hasBackend && !account.requireAccount('Para recomendar una canción necesitás una cuenta.')) return
    pauseForSheet()
    setSheetOpen(true)
  }

  async function publish(rec) {
    let published
    try {
      published = await publishAny(rec, { userId: auth.userId, groups })
    } catch (e) {
      console.warn(e)
      showToast('No se pudo publicar. Probá de nuevo.')
      return
    }
    // un disco: va a la sección Discos, donde aparece primero
    if (rec.kind === 'album') {
      if (!hasBackend) saveDemo(ALBUMS_KEY, published)
      setSheetOpen(false)
      showToast('Disco recomendado')
      navigate('/discos')
      return
    }
    // la primera recomendación real reemplaza a los ejemplos
    setRecs((prev) => [published, ...prev.filter((r) => !(hasBackend && r.example))])
    if (deUser) setSearchParams({})
    setFilter('Todas')
    setIndex(0)
    setSheetOpen(false)
    unlock()
    showToast('Recomendación publicada')
  }

  const message = status === 'error'
    ? 'No pude conectarme al catálogo. Revisá la conexión y recargá.'
    : 'Cargando recomendaciones…'

  return (
    <div className="app" ref={appRef}>
      <Header
        filters={filters}
        filter={deUser ? `@${deUser}` : filter}
        onFilter={changeFilter}
        onRecommend={openSheet}
        showAccount={hasBackend}
        profile={auth.profile ?? null}
        signedIn={Boolean(auth.userId)}
        onAccount={account.openAccount}
      />

      <Controls
        index={index}
        total={list.length}
        isPlaying={player.isPlaying}
        moment={current?.moment ?? ''}
        volume={player.volume}
        onToggle={toggle}
        onVolume={player.setVolume}
      >
        <LikeButton rec={current} />
      </Controls>

      <VinylCarousel
        stageRef={stageRef}
        items={list}
        index={index}
        spinning={player.isPlaying}
        unlocked={unlocked}
        onSelect={(i) => { unlock(); setIndex(i) }}
        onToggle={toggle}
        onStart={start}
        onPrev={goPrev}
        onNext={goNext}
        notes={notes}
      />

      <SongTitle text={current?.title ?? ''} art={current?.art} />
      <RecommendationInfo rec={current} message={message} />

      <RecommendSheet open={sheetOpen} communities={communities} onClose={() => setSheetOpen(false)} onPublish={publish} />
    </div>
  )
}
