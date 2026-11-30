export default function Header({ communities, filter, onFilter, onRecommend }) {
  return (
    <header className="header">
      <div className="logo">Qué escucho</div>
      <nav className="filters" aria-label="Comunidades">
        {['Todas', ...communities].map((c) => (
          <button key={c} className={`filter ${c === filter ? 'on' : ''}`} onClick={() => onFilter(c)}>
            {c}
          </button>
        ))}
      </nav>
      <button className="pill" onClick={onRecommend}>+ Recomendar</button>
    </header>
  )
}
