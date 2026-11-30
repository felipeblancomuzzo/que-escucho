import { useEffect, useState } from 'react'

/**
 * Placa de cine entre canciones (como un title card): al cambiar de disco aparece
 * el nombre del tema chiquito y centrado sobre el fondo, y después se desvanece
 * mientras entra todo lo demás.
 */
export default function TitleCard({ card }) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!card) return
    setVisible(true)
    const t = setTimeout(() => setVisible(false), 650)
    return () => clearTimeout(t)
  }, [card])

  return (
    <div className={`title-card ${visible ? 'show' : ''}`} aria-hidden="true">
      {card && (
        <div className="tc-inner">
          <span className="tc-small">Recomendada por {card.user}</span>
          <span className="tc-title">{card.title}</span>
          <span className="tc-small">Nº {String(card.number).padStart(2, '0')}</span>
        </div>
      )}
    </div>
  )
}
