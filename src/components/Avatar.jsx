import { findAvatar } from '../data/avatars'

// Dibujos de la etiqueta (en un lienzo de 100x100, centrados en 50,50)
function Symbol({ name, ink }) {
  const stroke = { fill: 'none', stroke: ink, strokeWidth: 3.2, strokeLinecap: 'round', strokeLinejoin: 'round' }
  switch (name) {
    case 'wave':
      return <path d="M34 50 Q38 42 42 50 T50 50 T58 50 T66 50" {...stroke} />
    case 'sun':
      return (
        <g {...stroke}>
          <circle cx="50" cy="50" r="6" fill={ink} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line key={a} x1="50" y1="38" x2="50" y2="34" transform={`rotate(${a} 50 50)`} />
          ))}
        </g>
      )
    case 'bolt':
      return <path d="M53 35 L42 52 L50 52 L47 65 L59 47 L51 47 Z" fill={ink} />
    case 'star':
      return <path d="M50 35 L54 46 L66 46 L56.5 53 L60 64 L50 57.5 L40 64 L43.5 53 L34 46 L46 46 Z" fill={ink} />
    case 'moon':
      return <path d="M54 36 A14 14 0 1 0 54 64 A17 17 0 0 1 54 36 Z" fill={ink} />
    case 'heart':
      return <path d="M50 63 C38 55 36 46 41 41.5 C45 38 49 40.5 50 44 C51 40.5 55 38 59 41.5 C64 46 62 55 50 63 Z" fill={ink} />
    case 'eye':
      return (
        <g>
          <path d="M35 50 Q50 37 65 50 Q50 63 35 50 Z" {...stroke} />
          <circle cx="50" cy="50" r="4.5" fill={ink} />
        </g>
      )
    case 'flower':
      return (
        <g fill={ink}>
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse key={a} cx="50" cy="41.5" rx="4.5" ry="7" transform={`rotate(${a} 50 50)`} />
          ))}
          <circle cx="50" cy="50" r="3.5" fill="none" stroke={ink} strokeWidth="2" />
        </g>
      )
    case 'note':
      return (
        <g>
          <ellipse cx="45" cy="59" rx="5.5" ry="4.2" fill={ink} transform="rotate(-20 45 59)" />
          <path d="M50 58 V37 L60 40" {...stroke} />
        </g>
      )
    case 'spiral':
      return <path d="M50 50 a2.5 2.5 0 0 1 5 0 a6 6 0 0 1 -12 0 a9.5 9.5 0 0 1 19 0 a13 13 0 0 1 -26 0" {...stroke} />
    case 'triangle':
      return <path d="M50 36 L63 60 L37 60 Z" {...stroke} />
    case 'smile':
      return (
        <g>
          <circle cx="44" cy="46" r="2.6" fill={ink} />
          <circle cx="56" cy="46" r="2.6" fill={ink} />
          <path d="M42 54 Q50 61 58 54" {...stroke} />
        </g>
      )
    default:
      return null
  }
}

/** Avatar de disco: vinilo negro con surcos y la etiqueta de color con un dibujo */
export default function Avatar({ id, size = 36, title }) {
  const a = findAvatar(id)
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={title || 'Avatar'}>
      <circle cx="50" cy="50" r="49" fill="#141414" />
      {[44, 39, 34].map((r) => (
        <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#2c2c2c" strokeWidth="0.8" />
      ))}
      <circle cx="50" cy="50" r="22" fill={a.label} />
      <Symbol name={a.symbol} ink={a.ink} />
      {/* brillo */}
      <path d="M18 30 A38 38 0 0 1 40 13" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
