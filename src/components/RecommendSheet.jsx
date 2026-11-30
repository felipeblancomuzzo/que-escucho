import { useEffect, useRef, useState } from 'react'
import { searchSongs } from '../services/itunes'

const PlayIcon = () => <svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
const PauseIcon = () => <svg viewBox="0 0 12 12"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>

/** Panel lateral para recomendar: buscar canción, escribir el porqué, momento y comunidad */
export default function RecommendSheet({ open, communities, onClose, onPublish }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [status, setStatus] = useState('idle') // idle | loading | done | error
  const [picked, setPicked] = useState(null)
  const [note, setNote] = useState('')
  const [moment, setMoment] = useState('')
  const [community, setCommunity] = useState(communities[0])
  const [peekingId, setPeekingId] = useState(null)
  const [highlight, setHighlight] = useState(-1)
  const searchSeq = useRef(0)
  const peekAudio = useRef(null)
  const inputRef = useRef(null)
  const noteRef = useRef(null)

  if (peekAudio.current === null) peekAudio.current = new Audio()

  // al abrir: foco en el buscador; al cerrar: limpiar todo
  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 450)
      return () => clearTimeout(t)
    }
    peekAudio.current.pause()
    setPeekingId(null)
    setQuery(''); setResults([]); setStatus('idle'); setPicked(null)
    setNote(''); setMoment(''); setCommunity(communities[0]); setHighlight(-1)
  }, [open, communities])

  // búsqueda con debounce: espera a que dejes de escribir
  useEffect(() => {
    const term = query.trim()
    if (term.length < 2) { setResults([]); setStatus('idle'); return }
    setStatus('loading')
    const seq = ++searchSeq.current
    const t = setTimeout(async () => {
      try {
        const found = await searchSongs(term, 8)
        if (seq !== searchSeq.current) return // llegó una búsqueda más nueva
        setResults(found); setStatus('done'); setHighlight(-1)
      } catch {
        if (seq === searchSeq.current) setStatus('error')
      }
    }, 280)
    return () => clearTimeout(t)
  }, [query])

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

  function choose(song) {
    peekAudio.current.pause()
    setPeekingId(null)
    setPicked(song)
    setTimeout(() => noteRef.current?.focus(), 0)
  }

  function onSearchKey(e) {
    if (!results.length) return
    if (e.key === 'ArrowDown') { e.preventDefault(); setHighlight((h) => Math.min(results.length - 1, h + 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHighlight((h) => Math.max(0, h - 1)) }
    else if (e.key === 'Enter' && highlight >= 0) { e.preventDefault(); choose(results[highlight]) }
  }

  const canPublish = picked && note.trim().length >= 3

  function publish() {
    if (!canPublish) return
    onPublish({
      ...picked,
      id: `${picked.trackId}-${Date.now()}`,
      note: note.trim(),
      moment: moment.trim() || 'Cualquier momento',
      community,
      user: '@vos',
      mine: true,
    })
  }

  return (
    <>
      <div className={`veil ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sheet ${open ? 'open' : ''}`} role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
        <h2 id="sheetTitle">Recomendá<br />una canción</h2>
        <p className="sub">Contá por qué, o para qué momento es.</p>

        {!picked ? (
          <div className="field">
            <label htmlFor="q">Canción</label>
            <input
              id="q" ref={inputRef} className="input" placeholder="Nombre o artista" autoComplete="off"
              value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onSearchKey}
            />
            {status !== 'idle' && (
              <div className="results">
                {status === 'loading' && <div className="status">Buscando…</div>}
                {status === 'error' && <div className="status">No pude buscar ahora. Probá de nuevo.</div>}
                {status === 'done' && !results.length && <div className="status">Sin resultados para “{query.trim()}”.</div>}
                {status === 'done' && results.map((s, i) => (
                  <div key={s.trackId} className={`opt ${i === highlight ? 'kb' : ''}`} onClick={() => choose(s)}>
                    <img src={s.thumb} alt="" />
                    <div><div className="t">{s.title}</div><div className="a">{s.artist} · {s.album}</div></div>
                    <button className="peek" aria-label="Escuchar preview" onClick={(e) => togglePeek(s, e)}>
                      {peekingId === s.trackId ? <PauseIcon /> : <PlayIcon />}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="field">
            <label>Canción</label>
            <div className="picked">
              <img src={picked.thumb} alt="" />
              <div style={{ minWidth: 0 }}><div className="t">{picked.title}</div><div className="a">{picked.artist}</div></div>
              <button className="link" onClick={() => setPicked(null)}>Cambiar</button>
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="noteIn">¿Por qué la recomendás?</label>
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
            <label htmlFor="communityIn">Comunidad</label>
            <select id="communityIn" className="input" value={community} onChange={(e) => setCommunity(e.target.value)}>
              {communities.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="actions">
          <button className="pill" onClick={onClose}>Cancelar</button>
          <button className="pill solid" disabled={!canPublish} onClick={publish}>Publicar</button>
        </div>
      </aside>
    </>
  )
}
