import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Header from '../components/Header'
import FitName from '../components/FitName'
import { PersonList, RecCard } from '../components/Cards'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import { fetchGroupBySlug, fetchGroupMembers, fetchGroupRecommendations } from '../services/db'
import { JoinButton, groupAccent, usePaperColors } from './GroupsPage'

/** Página de un grupo (/grupos/:slug): de qué se trata, unirse, lo recomendado ahí y quiénes están */
export default function GroupPage() {
  const { slug } = useParams()
  const account = useAccount()
  const { auth } = account
  const navigate = useNavigate()
  const [group, setGroup] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | notfound | error
  const [recs, setRecs] = useState(null)
  const [members, setMembers] = useState(null)
  const [tab, setTab] = useState('recs')

  usePaperColors(groupAccent(slug))

  useEffect(() => {
    if (!hasBackend) return
    let cancelled = false
    setStatus('loading'); setGroup(null); setRecs(null); setMembers(null); setTab('recs')
    ;(async () => {
      try {
        const g = await fetchGroupBySlug(slug)
        if (cancelled) return
        if (!g) { setStatus('notfound'); return }
        setGroup(g); setStatus('ready')
        const items = await fetchGroupRecommendations(g.id)
        if (!cancelled) setRecs(items)
      } catch (e) {
        console.warn(e)
        if (!cancelled) setStatus('error')
      }
    })()
    return () => { cancelled = true }
  }, [slug])

  // los miembros se traen al abrir su pestaña (y de nuevo si te unís o salís)
  useEffect(() => {
    if (!group || tab !== 'members' || members) return
    let cancelled = false
    fetchGroupMembers(group.id)
      .then((m) => { if (!cancelled) setMembers(m) })
      .catch((e) => { console.warn(e); if (!cancelled) setMembers([]) })
    return () => { cancelled = true }
  }, [group, tab, members])

  function openRec(r) {
    if (r.kind === 'album') navigate(`/discos?d=${r.id}`)
    else navigate(`/?grupo=${slug}&r=${r.id}`)
  }

  const header = (
    <Header
      filters={[]} filter="" onFilter={() => {}} onRecommend={() => navigate('/')}
      showAccount={hasBackend} profile={auth.profile ?? null} signedIn={Boolean(auth.userId)} onAccount={account.openAccount}
    />
  )

  if (!hasBackend || status === 'notfound' || status === 'error') {
    return (
      <div className="app profile-page">
        {header}
        <div className="profile-message">
          <p>{!hasBackend ? 'Los grupos se activan cuando la app está conectada a la base de datos.'
            : status === 'notfound' ? 'Ese grupo no existe (o es privado).' : 'No se pudo cargar el grupo. Probá recargar la página.'}</p>
          <Link to="/grupos" className="pill">Ver todos los grupos</Link>
        </div>
      </div>
    )
  }

  const covers = (recs || []).slice(0, 3)
  const songCount = (recs || []).filter((r) => r.kind !== 'album').length

  return (
    <div className="app profile-page">
      {header}

      {/* las tapas de lo último recomendado, apiladas a medio salir por la izquierda */}
      <div className="group-stack" aria-hidden="true">
        {covers.map((r, i) => (
          <span key={r.id} className="gs-disc" style={{ '--i': i }}><img src={r.art} alt="" /></span>
        ))}
        {!covers.length && <span className="gs-disc gs-empty" style={{ '--i': 0 }} />}
      </div>

      <main className="profile">
        <div className="profile-eyebrow"><Link to="/grupos" className="crumb">Grupos</Link></div>
        <FitName name={group?.name ?? slug} prefix="Grupo" />
        {group?.description && <p className="profile-real">{group.description}</p>}

        <div className="profile-actions">
          {group && <JoinButton group={group} onChange={(d) => { setGroup((g) => ({ ...g, members: g.members + d })); setMembers(null) }} />}
          {songCount > 0 && (
            <button className="pill" onClick={() => navigate(`/?grupo=${slug}`)}>▶ Escuchar este grupo</button>
          )}
        </div>

        <nav className="profile-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'recs'} className={`profile-tab ${tab === 'recs' ? 'on' : ''}`} onClick={() => setTab('recs')}>
            <b>{group?.recs ?? '–'}</b> {group?.recs === 1 ? 'Recomendación' : 'Recomendaciones'}
          </button>
          <button role="tab" aria-selected={tab === 'members'} className={`profile-tab ${tab === 'members' ? 'on' : ''}`} onClick={() => setTab('members')}>
            <b>{group?.members ?? '–'}</b> {group?.members === 1 ? 'Miembro' : 'Miembros'}
          </button>
        </nav>

        {tab === 'recs' && (
          !recs ? <p className="profile-empty">Cargando…</p>
            : !recs.length ? <p className="profile-empty">Todavía nadie recomendó nada acá. Elegí este grupo cuando recomiendes algo.</p>
            : (
              <div className="rec-grid">
                {recs.map((r) => <RecCard key={`${r.kind}-${r.id}`} rec={r} onOpen={() => openRec(r)} />)}
              </div>
            )
        )}
        {tab === 'members' && <PersonList people={members} empty="Todavía no hay nadie. ¡Sumate!" />}
      </main>
    </div>
  )
}
