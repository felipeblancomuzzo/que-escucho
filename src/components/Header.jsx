import { Link, NavLink } from 'react-router-dom'
import Avatar from './Avatar'

export default function Header({ filters = [], filter, onFilter, onRecommend, showAccount, profile, signedIn, onAccount }) {
  return (
    <header className="header">
      <Link to="/" className="logo">Qué escucho</Link>
      <nav className="filters" aria-label="Secciones y filtros">
        {/* secciones: canciones sueltas o discos enteros */}
        <NavLink to="/" end className={({ isActive }) => `section ${isActive ? 'on' : ''}`}>Canciones</NavLink>
        <NavLink to="/discos" className={({ isActive }) => `section ${isActive ? 'on' : ''}`}>Discos</NavLink>
        <NavLink to="/grupos" className={({ isActive }) => `section ${isActive ? 'on' : ''}`}>Grupos</NavLink>
        <NavLink to="/ranking" className={({ isActive }) => `section ${isActive ? 'on' : ''}`}>Ranking</NavLink>
        {filters.length > 0 && <span className="filters-sep" aria-hidden="true" />}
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
