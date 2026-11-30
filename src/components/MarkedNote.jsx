// La palabra a marcar: la más larga de la nota (de 5 letras o más), que suele ser la más significativa
function pickWord(note) {
  const words = note.match(/[\p{L}\p{N}]+/gu) || []
  let best = ''
  for (const w of words) if (w.length >= 5 && w.length > best.length) best = w
  return best
}

/**
 * La nota de la recomendación con una palabra encerrada por un trazo de marcador
 * que se dibuja solo, en el color de la tapa (como un póster intervenido a mano).
 */
export default function MarkedNote({ note }) {
  const word = pickWord(note)
  const i = word ? note.indexOf(word) : -1

  if (i < 0) return <>“{note}”</>

  return (
    <>
      “{note.slice(0, i)}
      <span className="marked">
        {word}
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
          {/* óvalo suelto, como hecho de un solo trazo con marcador */}
          <path
            pathLength="1"
            d="M8 26 C 6 10, 40 4, 70 6 C 92 8, 99 18, 94 28 C 88 38, 40 39, 16 33 C 4 30, 3 20, 14 14 C 22 10, 34 8, 46 8"
          />
        </svg>
      </span>
      {note.slice(i + word.length)}”
    </>
  )
}
