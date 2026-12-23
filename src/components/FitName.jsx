import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Nombre de usuario grande, en una sola línea, que ocupa el ancho disponible sin salirse.
 * El "@" va chiquito y apagado arriba, para que no se pise con el resto.
 */
export default function FitName({ name, max = 150, min = 30, prefix = '@' }) {
  const boxRef = useRef(null)
  const textRef = useRef(null)
  const [size, setSize] = useState(max)

  useLayoutEffect(() => {
    const box = boxRef.current, text = textRef.current
    if (!box || !text) return
    function fit() {
      // medimos a un tamaño fijo y calculamos el que entra justo
      const before = text.style.fontSize
      text.style.fontSize = '100px'
      const natural = text.scrollWidth
      text.style.fontSize = before // lo dejamos como estaba: React no lo vuelve a poner si el tamaño no cambia
      if (!natural) return
      setSize(Math.max(min, Math.min(max, Math.floor((100 * box.clientWidth) / natural))))
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(box)
    document.fonts?.ready.then(fit) // cuando termina de cargar Anton, el ancho cambia
    return () => ro.disconnect()
  }, [name, max, min])

  return (
    <h1 className="profile-name" ref={boxRef} aria-label={`${prefix === '@' ? '@' : ''}${name}`}>
      <span className="pn-at" aria-hidden="true">{prefix}</span>
      <span className="pn-text" ref={textRef} style={{ fontSize: size }} aria-hidden="true">{name}</span>
    </h1>
  )
}
