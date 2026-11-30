import { useEffect, useLayoutEffect, useRef, useState } from 'react'

// Mide el ancho del texto en Anton a 100px con un canvas (sin tocar el DOM)
const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
function measure(text) {
  const ctx = canvas.getContext('2d')
  ctx.font = '100px Anton'
  return ctx.measureText(text.toUpperCase()).width
}

// Si el título es muy largo, lo partimos en 2 líneas por el espacio más cercano al medio
function splitInTwo(text) {
  const words = text.split(' ')
  let best = 1
  let diff = Infinity
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (d < diff) { diff = d; best = i }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

function fit(text, width) {
  if (!text || !width) return { lines: [text], size: 60 }
  const isMobile = window.innerWidth < 760
  // el título se estira en vertical (--stretch en global.css), así que el tope de alto se divide por eso
  const stretch = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stretch')) || 1
  const maxSize = Math.min(window.innerHeight * (isMobile ? 0.17 : 0.33), 420) / stretch
  let lines = [text]
  let size = (100 * width) / measure(text)
  if (size < maxSize * 0.45 && text.includes(' ')) {
    lines = splitInTwo(text)
    size = (100 * width) / Math.max(...lines.map(measure))
  }
  return { lines, size: Math.min(size * 0.98, maxSize) }
}

/**
 * Título gigante que ocupa todo el ancho.
 * Al cambiar: las letras viejas suben y salen, las nuevas entran desde abajo, escalonadas.
 */
export default function SongTitle({ text }) {
  const ref = useRef(null)
  const [shown, setShown] = useState(text)
  const [phase, setPhase] = useState('in') // in | out | enter
  const [width, setWidth] = useState(0)
  const [fontsVersion, setFontsVersion] = useState(0) // sube cada vez que termina de cargar una fuente
  const [layout, setLayout] = useState({ lines: [text], size: 60 })

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(ref.current)
    // cuando termina de cargar Anton, volvemos a medir (antes se medía con otra fuente)
    const onFonts = () => setFontsVersion((v) => v + 1)
    document.fonts?.ready.then(onFonts)
    document.fonts?.addEventListener('loadingdone', onFonts)
    return () => {
      ro.disconnect()
      document.fonts?.removeEventListener('loadingdone', onFonts)
    }
  }, [])

  // 1) cálculo estimado con canvas
  useLayoutEffect(() => {
    setLayout(fit(shown, width))
  }, [shown, width, fontsVersion])

  // 2) corrección con el título ya dibujado: como cada letra va en su propio <span>
  //    se pierde el kerning y el texto real puede quedar un poco más ancho que lo medido.
  //    Si se pasa del ancho, lo achicamos lo justo para que no se corte.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !width) return
    const widest = Math.max(...[...el.querySelectorAll('.ln')].map((l) => l.scrollWidth))
    if (widest > width + 0.5) {
      setLayout((l) => ({ ...l, size: l.size * (width / widest) * 0.99 }))
    }
  }, [layout, width])

  useEffect(() => {
    if (text === shown) return
    setPhase('out')
    let raf1, raf2
    const t = setTimeout(() => {
      setShown(text)
      setPhase('enter')
      raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setPhase('in'))
      })
    }, 420)
    return () => {
      clearTimeout(t)
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  let n = 0
  return (
    <h1 ref={ref} className={`title ${phase === 'out' ? 'out' : ''}`} style={{ fontSize: layout.size }}>
      {layout.lines.map((line, li) => (
        <span className="ln" key={li}>
          {[...line].map((c) => {
            const i = n++
            return (
              <span
                key={i}
                className={`ch ${phase === 'enter' ? 'below' : ''}`}
                style={{ transitionDelay: `${i * (phase === 'out' ? 12 : 22)}ms` }}
              >
                {c === ' ' ? ' ' : c}
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}
