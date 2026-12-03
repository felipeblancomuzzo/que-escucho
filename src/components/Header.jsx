import { Link } from 'react-router-dom'
import Avatar from './Avatar'

export default function Header({ filters = [], filter, onFilter, onRecommend, showAccount, profile, signedIn, onAccount }) {
  return (
    <header className="header">
      <Link to="/" className="logo">Qué escucho</Link>
      <nav className="filters" aria-label="Filtros">
        {filters.map((c) => (
          <button key={c} className={`filter ${c === filter ? 'on' : ''}`} onClick={() => onFilter(c)}>
            {c}
          </button>
        ))}
      </nav>
      <div className="header-actions">
        {onRecommend && <button className="pill" onClick={onRecommend}>+ Recomendar</button>}
        {showAccount && (
          profile
            ? (
              <button className="account" onClick={onAccount} aria-label={`Tu perfil (@${profile.username})`} title={`@${profile.username}`}>
                <Avatar id={profile.avatar} size={36} />
              </button>
            )
            : signedIn
              // entraste pero todavía no hay perfil para mostrar: disco por defecto, no "Entrar"
              ? (
                <button className="account" onClick={onAccount} aria-label="Tu cuenta">
                  <Avatar size={36} />
                </button>
              )
              : <button className="filter enter" onClick={onAccount}>Entrar</button>
        )}
      </div>
    </header>
  )
}
