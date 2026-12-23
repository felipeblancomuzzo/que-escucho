import { Link } from 'react-router-dom'
import Avatar from './Avatar'

// tarjeta de una canción o un disco (en las recomendaciones y en "me gustan")
export function RecCard({ rec, onOpen }) {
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

export function PersonList({ people, empty }) {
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
            {p.role === 'admin' && <span className="person-role">Creó el grupo</span>}
          </Link>
        </li>
      ))}
    </ul>
  )
}
