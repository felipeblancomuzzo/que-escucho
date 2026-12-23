import { useEffect, useRef, useState } from 'react'
import { fetchAlbumTracks, searchAlbums, searchSongs } from '../services/itunes'

const PlayIcon = () => <svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
const PauseIcon = () => <svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>

/**
 * Panel lateral para recomendar una canción o un disco entero:
 * buscar, escribir el porqué, momento y comunidad (y en los discos, el tema favorito).
 */
export default function RecommendSheet({ open, communities, onClose, onPublish, initialKind = 'song', editing = null }) {
  const [kind, setKind] = useState(initialKind) // song | album
  const [tracks, setTracks] = useState(null)   // temas del disco elegido (para marcar el favorito)
  const [favoriteId, setFavoriteId] = useState('')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [picked, setPicked] = useState(null)
  const [note, setNote] = useState('')
  const [moment, setMoment] = useState('')
  const [community, setCommunity] = useState('') // '' = sin grupo (no es obligatorio)
  const [peekingId, setPeekingId] = useState(null)
  const [highlight, setHighlight] = useState(-1)
  const searchSeq = useRef(0)
  const peekAudio = useRef(null)
  const inputRef = useRef(null)
  const noteRef = useRef(null)
  const [publishing, setPublishing] = useState(false)
  const publishingRef = useRef(false) // para que un doble toque no publique dos veces

  if (peekAudio.current === null) peekAudio.current = new Audio()

  // al abrir: foco en el buscador; al cerrar: limpiar todo
  useEffect(() => {
    if (open && editing) {
      // editar: la canción o el disco quedan fijos; se cambia la nota, el momento, el grupo y el favorito
      setKind(editing.kind === 'album' ? 'album' : 'song')
      setPicked(editing)
      setNote(editing.note || '')
      setMoment(editing.moment && editing.moment !== 'Cualquier momento' ? editing.moment : '')
      setCommunity(communities.includes(editing.community) ? editing.community : '')
      if (editing.kind === 'album') {
        setFavoriteId(editing.favoriteTrackId || '')
        setTracks(null)
        fetchAlbumTracks(editing.collectionId).then((t) => {
          setTracks(t)
          // los ejemplos marcan el favorito por nombre: lo buscamos en la lista
          if (!editing.favoriteTrackId && editing.favoriteTrackTitle) {
            const f = t.find((x) => x.title.toLowerCase() === editing.favoriteTrackTitle.toLowerCase())
            if (f) setFavoriteId(f.trackId)
          }
        }).catch(() => setTracks([]))
      }
      const t = setTimeout(() => noteRef.current?.focus(), 450)
      return () => clearTimeout(t)
    }
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 450)
      return () => clearTimeout(t)
    }
    peekAudio.current.pause()
    setPeekingId(null)
    setQuery(''); setResults([]); setStatus('idle'); setPicked(null)
    setNote(''); setMoment(''); setCommunity(''); setHighlight(-1)
    setKind(initialKind); setTracks(null); setFavoriteId('')
  }, [open, communities, initialKind, editing])

  // cambiar entre canción y disco: se vuelve a buscar lo mismo, pero del otro tipo
  function switchKind(k) {
    if (k === kind) return
    peekAudio.current.pause(); setPeekingId(null)
    setKind(k); setPicked(null); setResults([]); setTracks(null); setFavoriteId('')
    setTimeout(() => inputRef.current?.focus(), 0)
  }

  // búsqueda con debounce: espera a que dejes de escribir
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) { setResults([]); setStatus('idle'); return }
    setStatus('loading')
    const seq = ++searchSeq.current
    const t = setTimeout(async () => {
      try {
        const found = kind === 'album' ? await searchAlbums(term, 8) : await searchSongs(term, 8)
        if (seq !== searchSeq.current) return // llegó una búsqueda más nueva
        setResults(found); setStatus('done'); setHighlight(-1)
      } catch {
        if (seq === searchSeq.current) setStatus('error')
      }
    }, 280)
    return () => clearTimeout(t)
  }, [query, kind])

  useEffect(() => {
    const audio = peekAudio.current
    const stop = () => setPeekingId(null)
    audio.addEventListener('ended', stop)
    return () => { audio.pause(); audio.removeEventListener('ended', stop) }
  }, [])

  function togglePeek(song, e) {
    e.stopPropagation()
    const audio = peekAudio.current
    if (peekingId === song.trackId) { audio.pause(); setPeekingId(null); return }
    audio.src = song.preview
    audio.play().catch(() => {})
    setPeekingId(song.trackId)
  }

  function choose(item) {
    peekAudio.current.pause()
    setPeekingId(null)
    setPicked(item)
    if (item.collectionId && !item.trackId) {
      // disco: traemos sus temas para poder marcar el favorito
      setTracks(null); setFavoriteId('')
      fetchAlbumTracks(item.collectionId).then(setTracks).catch(() => setTracks([]))
    }
    setTimeout(() => noteRef.current?.focus(), 0)
  }

  function onSearchKey(e) {
    if (!results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(results.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)) }
    else if (e.key === 'Enter' && highlight >= 0) { e.preventDefault(); choose(results[highlight]) }
  }

  const canPublish = picked && note.trim().length >= 3

  // deja el panel vacío, listo para otra recomendación
  function reset() {
    peekAudio.current.pause()
    setPeekingId(null)
    setQuery(''); setResults([]); setStatus('idle'); setPicked(null)
    setNote(''); setMoment(''); setCommunity(''); setHighlight(-1)
    setTracks(null); setFavoriteId('')
  }

  async function publish() {
    if (!canPublish || publishingRef.current) return
    publishingRef.current = true
    setPublishing(true)
    const favorite = tracks?.find((t) => t.trackId === favoriteId) || null
    const ok = await onPublish({
      ...picked,
      kind,
      favoriteTrackId: favorite?.trackId ?? null,
      favoriteTrackTitle: favorite?.title ?? null,
      id: editing ? editing.id : `${picked.trackId || picked.collectionId}-${Date.now()}`,
      editOf: editing?.id ?? null, // si viene, es una edición
      note: note.trim(),
      moment: moment.trim() || 'Cualquier momento',
      community: community || 'General',
      user: '@vos',
      mine: true,
    })
    publishingRef.current = false
    setPublishing(false)
    if (ok !== false) reset() // publicado: se borra todo; si falló, queda lo escrito para reintentar
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
        <h2 id="sheetTitle">{editing ? <>Editá tu<br />recomendación</> : <>Recomendá<br />{kind === 'album' ? 'un disco' : 'una canción'}</>}</h2>
        <p className="sub">{editing ? 'Cambiá la nota, el momento o el grupo.' : 'Contá por qué, o para qué momento es.'}</p>

        {!editing && (
          <div className="kind-switch" role="tablist" aria-label="Qué querés recomendar">
            <button role="tab" aria-selected={kind === 'song'} className={kind === 'song' ? 'on' : ''} onClick={() => switchKind('song')}>Canción</button>
            <button role="tab" aria-selected={kind === 'album'} className={kind === 'album' ? 'on' : ''} onClick={() => switchKind('album')}>Disco</button>
          </div>
        )}

        {!picked ? (
          <div className="field">
            <label htmlFor="q">{kind === 'album' ? 'Disco' : 'Canción'}</label>
            <input
              id="q" ref={inputRef} className="input" placeholder={kind === 'album' ? 'Nombre del disco o artista' : 'Nombre o artista'} autoComplete="off"
              value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onSearchKey}
            />
            {status !== 'idle' && (
              <div className="results">
                {status === 'loading' && <div className="status">Buscando…</div>}
                {status === 'error' && <div className="status">No pude buscar ahora. Probá de nuevo.</div>}
                {status === 'done' && !results.length && <div className="status">Sin resultados para “{query.trim()}”.</div>}
                {status === 'done' && results.map((s, i) => (
                  <div key={s.trackId || s.collectionId} className={`opt ${i === highlight ? 'kb' : ''}`} onClick={() => choose(s)}>
                    <img src={s.thumb} alt="" />
                    <div>
                      <div className="t">{s.title}</div>
                      <div className="a">{s.artist} · {s.album || [s.year, `${s.trackCount} temas`].filter(Boolean).join(' · ')}</div>
                    </div>
                    {s.preview && (
                      <button className="peek" aria-label="Escuchar preview" onClick={(e) => togglePeek(s, e)}>
                        {peekingId === s.trackId ? <PauseIcon /> : <PlayIcon />}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="field">
              <label>{kind === 'album' ? 'Disco' : 'Canción'}</label>
              <div className="picked">
                <img src={picked.thumb} alt="" />
                <div style={{ minWidth: 0 }}><div className="t">{picked.title}</div><div className="a">{picked.artist}</div></div>
                {!editing && <button className="link" onClick={() => { setPicked(null); setTracks(null); setFavoriteId('') }}>Cambiar</button>}
              </div>
            </div>
            {kind === 'album' && (
              <div className="field">
                <label htmlFor="favIn">Tu tema favorito <span className="opt-label">(opcional)</span></label>
                <select id="favIn" className="input" value={favoriteId} disabled={!tracks} onChange={(e) => setFavoriteId(e.target.value)}>
                  <option value="">{tracks ? 'Ninguno en especial' : 'Cargando temas…'}</option>
                  {tracks?.map((t, i) => <option key={t.trackId} value={t.trackId}>{i + 1}. {t.title}</option>)}
                </select>
              </div>
            )}
          </>
        )}

        <div className="field">
          <label htmlFor="noteIn">¿Por qué {kind === 'album' ? 'lo' : 'la'} recomendás?</label>
          <textarea
            id="noteIn" ref={noteRef} className="input" maxLength={140}
            placeholder="Para manejar de noche con la ventanilla baja…"
            value={note} onChange={(e) => setNote(e.target.value)}
          />
          <div className="count-ch">{note.length}/140</div>
        </div>

        <div className="row">
          <div className="field">
            <label htmlFor="momentIn">Momento</label>
            <input id="momentIn" className="input" placeholder="Domingo a la tarde" maxLength={28}
              value={moment} onChange={(e) => setMoment(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="communityIn">Grupo <span className="opt-label">(opcional)</span></label>
            <select id="communityIn" className="input" value={community} onChange={(e) => setCommunity(e.target.value)}>
              <option value="">Sin grupo</option>
              {communities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="actions">
          <button className="pill" onClick={onClose}>Cancelar</button>
          <button className="pill solid" disabled={!canPublish || publishing} onClick={publish}>{publishing ? (editing ? 'Guardando…' : 'Publicando…') : editing ? 'Guardar cambios' : 'Publicar'}</button>
        </div>
      </aside>
    </>
  )
}
