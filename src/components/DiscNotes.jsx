/**
 * Anotaciones sobre el disco del medio (como en el póster de "Marty Supreme"):
 * puntitos numerados con un dato chiquito al lado. No giran con el disco: anotan el objeto.
 */

// lugares fijos sobre el disco (en % de su tamaño), lejos del centro;
// los de la izquierda llevan el texto a la izquierda del punto
const SPOTS = [
  { x: 22, y: 30, side: 'left' },
  { x: 74, y: 22, side: 'right' },
  { x: 80, y: 64, side: 'right' },
  { x: 28, y: 74, side: 'left' },
]

export default function DiscNotes({ notes, songKey }) {
  return (
    // key: al cambiar de canción se vuelven a montar y se animan de nuevo
    <div className="disc-notes" key={songKey} aria-hidden="true">
      {notes.slice(0, SPOTS.length).map((note, i) => {
        const spot = SPOTS[i]
        return (
          <div
            key={note.label}
            className={`disc-note ${spot.side}`}
            style={{ left: `${spot.x}%`, top: `${spot.y}%`, animationDelay: `${700 + i * 120}ms` }}
          >
            <span className="dot">{i + 1}</span>
            <span className="note-text"><b>{note.label}</b> {note.value}</span>
          </div>
        )
      })}
    </div>
  )
}
