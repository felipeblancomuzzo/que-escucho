import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Header from '../components/Header'
import { AVATARS } from '../data/avatars'
import { hasBackend } from '../lib/supabase'
import { useAccount } from '../context/AccountContext'
import { createGroup, fetchGroupsWithCounts } from '../services/db'

// cada grupo tiene "su" color, siempre el mismo (sale de su nombre)
export function groupAccent(slug = '') {
  let h = 0
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0
  return AVATARS[h % AVATARS.length].accent
}

export function usePaperColors(accent) {
  useEffect(() => {
    const root = document.documentElement.style
    root.setProperty('--bg', '#f8f7f4')
    root.setProperty('--ink', '#1c1c1a')
    root.setProperty('--accent', accent)
  }, [accent])
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

/** Botón de unirse / salir de un grupo (se usa en la lista y en la página del grupo) */
export function JoinButton({ group, onChange, className = '' }) {
  const account = useAccount()
  const { memberships, showToast } = account
  const [busy, setBusy] = useState(false)
  const role = memberships.roles[group.id]

  async function click(e) {
    e.preventDefault(); e.stopPropagation()
    if (!account.requireAccount('Para unirte a un grupo necesitás una cuenta.')) return
    if (role === 'admin') return showToast('Creaste este grupo: no podés salir')
    setBusy(true)
    const ok = role ? await memberships.leave(group.id) : await memberships.join(group.id)
    setBusy(false)
    if (!ok) return showToast('No se pudo. Probá de nuevo.')
    onChange?.(role ? -1 : 1)
    showToast(role ? `Saliste de ${group.name}` : `Te uniste a ${group.name}`)
  }

  return (
    <button className={`pill join ${role ? 'in' : 'solid'} ${className}`} onClick={click} disabled={busy}>
      {role === 'admin' ? 'Tu grupo' : role ? <><span className="j-on">Sos miembro</span><span className="j-off">Salir</span></> : 'Unirme'}
    </button>
  )
}

/** Grupos (/grupos): todos los grupos, unirse con un toque y crear uno nuevo */
export default function GroupsPage() {
  const account = useAccount()
  const { auth, memberships, showToast } = account
  const navigate = useNavigate()
  const [groups, setGroups] = useState(null)
  const [error, setError] = useState(false)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  usePaperColors('#e0550a')

  useEffect(() => {
    if (!hasBackend) return
    let cancelled = false
    fetchGroupsWithCounts()
      .then((g) => { if (!cancelled) setGroups(g) })
      .catch((e) => { console.warn(e); if (!cancelled) setError(true) })
    return () => { cancelled = true }
  }, [])

  // primero los tuyos; después los que más gente tienen
  const sorted = useMemo(() => groups && [...groups].sort((a, b) =>
    (memberships.isMember(b.id) - memberships.isMember(a.id)) || (b.members - a.members) || a.name.localeCompare(b.name)
  ), [groups, memberships])

  function openCreate() {
    if (!account.requireAccount('Para crear un grupo necesitás una cuenta.')) return
    setCreating(true)
  }

  async function submit(e) {
    e.preventDefault()
    const n = name.trim()
    if (n.length < 3) return setFormError('El nombre tiene que tener al menos 3 letras.')
    setBusy(true); setFormError('')
    try {
      const g = await createGroup({ name: n, description, userId: auth.userId })
      memberships.markAdmin(g.id)
      showToast(`Creaste ${g.name}`)
      navigate(`/grupos/${g.slug}`)
    } catch (err) {
      console.warn(err)
      setFormError(err.code === '23505' ? 'Ya hay un grupo con ese nombre. Probá con otro.'
        : err.code === 'short' ? 'Usá al menos 3 letras o números en el nombre.'
        : 'No se pudo crear el grupo. Probá de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  const header = (
    <Header
      filters={[]} filter="" onFilter={() => {}} onRecommend={() => navigate('/')}
      showAccount={hasBackend} profile={auth.profile ?? null} signedIn={Boolean(auth.userId)} onAccount={account.openAccount}
    />
  )

  if (!hasBackend || error) {
    return (
      <div className="app profile-page">
        {header}
        <div className="profile-message">
          <p>{!hasBackend ? 'Los grupos se activan cuando la app está conectada a la base de datos.' : 'No se pudieron cargar los grupos. Probá recargar la página.'}</p>
          <Link to="/" className="pill">Volver al inicio</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="app profile-page groups-page">
      {header}
      <main className="groups">
        <div className="profile-eyebrow">Comunidades</div>
        <h1 className="groups-title">Grupos</h1>
        <p className="groups-sub">Gente que recomienda para lo mismo. Unite y sus recomendaciones aparecen como filtro en el inicio.</p>

        {creating ? (
          <form className="group-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="gName">Nombre</label>
              <input id="gName" className="input" maxLength={40} autoFocus placeholder="Por ejemplo: Para estudiar" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="gDesc">De qué se trata <span className="opt-label">(opcional)</span></label>
              <textarea id="gDesc" className="input" maxLength={200} rows={2} placeholder="Una línea que cuente para qué es" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            {formError && <p className="v small auth-error">{formError}</p>}
            <div className="actions">
              <button type="button" className="pill" onClick={() => { setCreating(false); setFormError('') }}>Cancelar</button>
              <button type="submit" className="pill solid" disabled={busy || name.trim().length < 3}>{busy ? 'Creando…' : 'Crear grupo'}</button>
            </div>
          </form>
        ) : (
          <div className="profile-actions"><button className="pill solid" onClick={openCreate}>+ Crear grupo</button></div>
        )}

        {!sorted ? <p className="profile-empty">Cargando…</p> : (
          <ol className="group-list">
            {sorted.map((g, i) => (
              <li key={g.id} style={{ '--g': groupAccent(g.slug) }}>
                <Link to={`/grupos/${g.slug}`} className="group-row">
                  <span className="gr-n">{String(i + 1).padStart(2, '0')}</span>
                  <span className="gr-main">
                    <span className="gr-name">{g.name}</span>
                    {g.description && <span className="gr-desc">{g.description}</span>}
                    <span className="gr-meta">{plural(g.members, 'miembro', 'miembros')} · {plural(g.recs, 'recomendación', 'recomendaciones')}</span>
                  </span>
                  <JoinButton group={g} onChange={(d) => setGroups((list) => list.map((x) => (x.id === g.id ? { ...x, members: x.members + d } : x)))} />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </main>
    </div>
  )
}
