import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import { fetchRanking } from '../services/db'
import { usePaperColors } from './GroupsPage'

const KINDS = [{ id: 'song', label: 'Canciones' }, { id: 'album', label: 'Discos' }]
const PERIODS = [
  { id: 'week', label: 'Esta semana', days: 7 },
  { id: 'month', label: 'Este mes', days: 30 },
  { id: 'all', label: 'Siempre', days: null },
]
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

const PlayIcon = () => <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
const PauseIcon = () => <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor" /></svg>

/** Ranking (/ranking): lo que más gente recomendó, en canciones o discos, por semana, mes o de siempre */
export default function RankingPage() {
  const account = useAccount()
  const { auth, showToast } = account
  const navigate = useNavigate()
  const [kind, setKind] = useState('song')
  const [period, setPeriod] = useState('month')
  const [rows, setRows] = useState(null)
  const [error, setError] = useState(false)
  const [playing, setPlaying] = useState(null) // key del tema que suena
  const audioRef = useRef(null)

  usePaperColors('#1d3b70')

  useEffect(() => {
    if (!hasBackend) return
    let cancelled = false
    setRows(null); setError(false)
    const days = PERIODS.find((p) => p.id === period).days
    const since = days ? new Date(Date.now() - days * 86400000).toISOString() : null
    fetchRanking(kind, since)
      .then((r) => { if (!cancelled) setRows(r) })
      .catch((e) => { console.warn(e); if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [kind, period])

  // un solo audio para toda la página; se corta al irte
  useEffect(() => {
    const a = new Audio()
    a.addEventListener('ended', () => setPlaying(null))
    audioRef.current = a
    return () => { a.pause(); a.src = '' }
  }, [])

  useEffect(() => { audioRef.current?.pause(); setPlaying(null) }, [kind, period])

  function togglePreview(row, e) {
    e.stopPropagation()
    const a = audioRef.current
    if (playing === row.key) { a.pause(); setPlaying(null); return }
    a.src = row.preview
    a.play().then(() => setPlaying(row.key)).catch(() => showToast('No se pudo reproducir esta preview'))
  }

  function open(row) {
    if (row.kind === 'album') navigate(`/discos?d=${row.latestRec}`)
    else navigate(`/?de=${row.latestUser}&r=${row.latestRec}`)
  }

  const header = (
    <Header
      filters={[]} filter="" onFilter={() => {}} onRecommend={() => navigate('/')}
      showAccount={hasBackend} profile={auth.profile ?? null} signedIn={Boolean(auth.userId)} onAccount={account.openAccount}
    />
  )

  if (!hasBackend) {
    return (
      <div className="app profile-page">
        {header}
        <div className="profile-message">
          <p>El ranking se activa cuando la app está conectada a la base de datos.</p>
          <Link to="/" className="pill">Volver al inicio</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="app profile-page ranking-page">
      {header}
      <main className="groups">
        <div className="profile-eyebrow">Lo más recomendado</div>
        <h1 className="groups-title">Ranking</h1>

        <div className="ranking-switches">
          <div className="kind-switch" role="tablist" aria-label="Qué ranking">
            {KINDS.map((k) => (
              <button key={k.id} role="tab" aria-selected={kind === k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}>{k.label}</button>
            ))}
          </div>
          <div className="periods" role="tablist" aria-label="Período">
            {PERIODS.map((p) => (
              <button key={p.id} role="tab" aria-selected={period === p.id} className={`filter ${period === p.id ? 'on' : ''}`} onClick={() => setPeriod(p.id)}>{p.label}</button>
            ))}
          </div>
        </div>

        {error ? <p className="profile-empty">No se pudo cargar el ranking. Probá recargar la página.</p>
          : !rows ? <p className="profile-empty">Cargando…</p>
          : !rows.length ? (
            <p className="profile-empty">
              {period === 'all' ? 'Todavía no hay nada recomendado.' : 'En este período no se recomendó nada todavía. Probá con "Siempre".'}
            </p>
          ) : (
            <ol className="ranking">
              {rows.map((r, i) => (
                <li key={r.key} className={`rk-row ${i < 3 ? `top top-${i + 1}` : ''}`} onClick={() => open(r)}>
                  <span className="rk-n">{i + 1}</span>
                  <span className={`rk-disc ${playing === r.key ? 'spin' : ''}`}><img src={r.art} alt="" loading="lazy" /></span>
                  <span className="rk-main">
                    <span className="rk-title">{r.title}</span>
                    <span className="rk-artist">{[r.artist, r.sub].filter(Boolean).join(' · ')}</span>
                    <span className="rk-note">“{r.latestNote}” <span className="rk-by">— @{r.latestUser}</span></span>
                  </span>
                  <span className="rk-stats">
                    <b>{r.recommenders}</b> {r.recommenders === 1 ? 'persona' : 'personas'}
                    {r.likes > 0 && <span className="rk-likes">♥ {r.likes}</span>}
                  </span>
                  {r.preview && (
                    <button className="round rk-play" onClick={(e) => togglePreview(r, e)} aria-label={playing === r.key ? 'Pausar' : 'Escuchar preview'}>
                      {playing === r.key ? <PauseIcon /> : <PlayIcon />}
                    </button>
                  )}
                </li>
              ))}
            </ol>
          )}
        {rows?.length > 0 && (
          <p className="ranking-foot">
            Ordenado por cuántas personas distintas {kind === 'album' ? 'recomendaron cada disco' : 'recomendaron cada canción'}; si empatan, por likes.
            {' '}{plural(rows.length, 'resultado', 'resultados')}.
          </p>
        )}
      </main>
    </div>
  )
}
