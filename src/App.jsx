import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Header from './components/Header'
import VinylCarousel from './components/VinylCarousel'
import Controls from './components/Controls'
import SongTitle from './components/SongTitle'
import RecommendationInfo from './components/RecommendationInfo'
import RecommendSheet from './components/RecommendSheet'
import Toast from './components/Toast'
import TitleCard from './components/TitleCard'
import { COMMUNITIES, SEED } from './data/seed'
import { searchSongs } from './services/itunes'
import { usePreviewPlayer } from './hooks/usePreviewPlayer'
import { useAlbumColor } from './hooks/useAlbumColor'
import { useNavigationInput } from './hooks/useNavigationInput'
import { useParallax } from './hooks/useParallax'

const STORAGE_KEY = 'qe_recs'

// recomendaciones propias guardadas en este navegador (hasta que haya backend)
function loadSaved() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch { return [] }
}

export default function App() {
  const [recs, setRecs] = useState(loadSaved)
  const [status, setStatus] = useState('loading') // loading | ready | error
  const [filter, setFilter] = useState('Todas')
  const [index, setIndex] = useState(0)
  const [unlocked, setUnlocked] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const stageRef = useRef(null)
  const appRef = useRef(null)
  const unlockedRef = useRef(false)    // el navegador exige un primer toque para reproducir con sonido
  const userPausedRef = useRef(false)

  const list = useMemo(
    () => (filter === 'Todas' ? recs : recs.filter((r) => r.community === filter)),
    [recs, filter]
  )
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
      { label: 'Recomendada por', value: count === 1 ? '1 persona' : `${count} personas` },
    ].filter(Boolean)
  }, [current, recs])

  // placa de cine: aparece cada vez que cambia la canción (no en la primera carga)
  const [card, setCard] = useState(null)
  const prevIdRef = useRef(null)
  useEffect(() => {
    if (!current) return
    if (prevIdRef.current && prevIdRef.current !== current.id) {
      setCard({ title: current.title, user: current.user, number: index + 1, at: Date.now() })
    }
    prevIdRef.current = current.id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])

  const showToast = useCallback((message) => setToast({ message, id: Date.now() }), [])

  const next = useCallback(() => setIndex((i) => (list.length ? (i + 1) % list.length : 0)), [list.length])
  const prev = useCallback(() => setIndex((i) => (list.length ? (i - 1 + list.length) % list.length : 0)), [list.length])

  const player = usePreviewPlayer(next) // cuando termina la preview, pasa sola a la siguiente
  useAlbumColor(current?.art)
  useParallax(appRef)

  // cargar las recomendaciones de ejemplo desde iTunes
  useEffect(() => {
    let cancelled = false
    Promise.all(
      SEED.map(async (s) => {
        try {
          const [song] = await searchSongs(s.query, 1)
          return song ? { ...song, ...s, id: `seed-${song.trackId}` } : null
        } catch {
          return null
        }
      })
    ).then((found) => {
      if (cancelled) return
      const ok = found.filter(Boolean)
      setRecs((prev) => [...prev, ...ok])
      setStatus(ok.length || loadSaved().length ? 'ready' : 'error')
    })
    return () => { cancelled = true }
  }, [])

  // guardar las recomendaciones propias
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recs.filter((r) => r.mine))) } catch { /* sin storage */ }
  }, [recs])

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

  useNavigationInput({ stageRef, enabled: !sheetOpen && list.length > 0, onNext: goNext, onPrev: goPrev, onToggle: toggle })

  useEffect(() => {
    if (!sheetOpen) return
    const onEsc = (e) => e.key === 'Escape' && setSheetOpen(false)
    window.addEventListener('keydown', onEsc)
    return () => window.removeEventListener('keydown', onEsc)
  }, [sheetOpen])

  function changeFilter(c) {
    const items = c === 'Todas' ? recs : recs.filter((r) => r.community === c)
    if (!items.length) return showToast('Todavía no hay recomendaciones acá')
    setFilter(c)
    setIndex(0)
  }

  function openSheet() {
    if (player.isPlaying) {
      userPausedRef.current = true
      player.pause()
    }
    setSheetOpen(true)
  }

  function publish(rec) {
    setRecs((prev) => [rec, ...prev])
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
      <Header communities={COMMUNITIES} filter={filter} onFilter={changeFilter} onRecommend={openSheet} />

      <Controls
        index={index}
        total={list.length}
        isPlaying={player.isPlaying}
        moment={current?.moment ?? ''}
        volume={player.volume}
        onToggle={toggle}
        onVolume={player.setVolume}
      />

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

      <RecommendSheet open={sheetOpen} communities={COMMUNITIES} onClose={() => setSheetOpen(false)} onPublish={publish} />
      <TitleCard card={card} />
      <Toast toast={toast} />
    </div>
  )
}
