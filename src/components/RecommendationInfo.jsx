import { useDelayedSwap } from '../hooks/useDelayedSwap'
import { Link } from 'react-router-dom'
import MarkedNote from './MarkedNote'
import { hasBackend } from '../lib/supabase'
import OwnerActions from './OwnerActions'

/** Fila de abajo: por qué la recomienda, comunidad y artista */
export default function RecommendationInfo({ rec, message, mine = false, onEdit, onDelete }) {
  const [shown, isOut] = useDelayedSwap(rec)
  const cls = (col, delay) => ({ className: `${col} fade ${isOut ? 'out' : ''}`, style: { transitionDelay: isOut ? '0ms' : `${delay}ms` } })

  if (!shown) {
    return (
      <section className="info">
        <div className="why">
          <div className="icon"><i /></div>
          <div><div className="v">{message}</div></div>
        </div>
      </section>
    )
  }

  return (
    <section className="info">
      <div {...cls('col-why', 120)}>
        <div className="why">
          <div className="icon"><i /></div>
          <div>
            <div className="k">Por qué la recomienda {hasBackend && !shown.example
              ? <Link className="user-link" to={`/${shown.user}`}>{shown.user}</Link>
              : shown.user}</div>
            {/* key: al cambiar de canción el trazo se vuelve a dibujar */}
            <div className="v" key={shown.id}><MarkedNote note={shown.note} /></div>
            {mine && shown.id === rec?.id && <OwnerActions rec={shown} onEdit={onEdit} onDelete={onDelete} />}
          </div>
        </div>
      </div>
      <div {...cls('col-meta', 190)}>
        <div>
          <div className="k">Grupo</div>
          <div className="v">{shown.community && shown.community !== 'General' ? shown.community : 'Sin grupo'}</div>
          <div className="v small">{[shown.album, shown.genre].filter(Boolean).join(' · ')}</div>
        </div>
      </div>
      <div {...cls('col-artist', 260)}>
        <div className="artist">{shown.artist}</div>
      </div>
    </section>
  )
}
