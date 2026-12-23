import { useDelayedSwap } from '../hooks/useDelayedSwap'
import { CAN_SET_VOLUME } from '../hooks/usePreviewPlayer'

const pad = (n) => String(n).padStart(2, '0')

function VolumeIcon({ volume }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M2 6h2.5L8 3v10L4.5 10H2z" fill="currentColor" />
      {volume > 0 && <path d="M10.5 5.5a3.5 3.5 0 0 1 0 5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
      {volume > 0.5 && <path d="M12.3 3.6a6 6 0 0 1 0 8.8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
      {volume === 0 && <path d="M11 6l4 4M15 6l-4 4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />}
    </svg>
  )
}

/** Fila chica arriba del título: número de tema, play/pausa, momento y volumen */
export default function Controls({ index, total, isPlaying, moment, volume, onToggle, onVolume, children }) {
  const [shownMoment, isOut] = useDelayedSwap(moment)

  return (
    <div className="controls">
      <div className="controls-left">
        <span className="count">{total > 0 && <><b>{pad(index + 1)}</b> / {pad(total)}</>}</span>
        <button className="play-toggle" onClick={onToggle} aria-label={isPlaying ? 'Pausar' : 'Reproducir'}>
          {isPlaying ? 'Pausa' : 'Play'}
        </button>
        {children /* el corazón de la canción actual */}
        <span className={`moment fade ${isOut ? 'out' : ''}`}>{shownMoment}</span>
      </div>

      <label className="volume" style={{ '--vol': `${volume * 100}%` }}>
        <button
          className="vol-icon"
          onClick={(e) => { e.preventDefault(); onVolume(volume > 0 ? 0 : 0.8) }}
          aria-label={volume > 0 ? 'Silenciar' : 'Activar sonido'}
        >
          <VolumeIcon volume={volume} />
        </button>
        {/* en iPhone la barra no tendría efecto: queda solo el botón de silenciar */}
        {CAN_SET_VOLUME && (
          <input
            type="range" min="0" max="1" step="0.01" value={volume}
            onChange={(e) => onVolume(parseFloat(e.target.value))}
            aria-label="Volumen"
          />
        )}
      </label>
    </div>
  )
}
