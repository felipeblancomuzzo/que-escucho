import { useDelayedSwap } from '../hooks/useDelayedSwap'

const pad = (n) => String(n).padStart(2, '0')

export default function Controls({ index, total, isPlaying, moment, onPrev, onNext, onToggle }) {
  const [shownMoment, isOut] = useDelayedSwap(moment)

  return (
    <div className="controls">
      <div className="count">
        {total > 0 && <><b>{pad(index + 1)}</b> / {pad(total)}</>}
      </div>

      <div className="bar">
        <button className="ctl" onClick={onPrev} aria-label="Recomendación anterior">
          <svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button className="ctl" onClick={onToggle} aria-label={isPlaying ? 'Pausar' : 'Reproducir'}>
          <svg viewBox="0 0 16 16">
            {isPlaying
              ? <path d="M5 3h2v10H5zM9 3h2v10H9z" fill="currentColor" />
              : <path d="M5 3l8 5-8 5z" fill="currentColor" />}
          </svg>
        </button>
        <button className="ctl" onClick={onNext} aria-label="Recomendación siguiente">
          <svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

      <div className={`moment fade ${isOut ? 'out' : ''}`}>{shownMoment}</div>
    </div>
  )
}
