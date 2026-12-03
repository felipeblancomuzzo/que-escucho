import { useEffect, useRef, useState } from 'react'
import DiscNotes from './DiscNotes'

const RPM_33 = 200 // grados por segundo

// distancia de cada disco al del medio, dando la vuelta (la lista es circular)
function offsetOf(i, index, total) {
  let o = i - index
  if (o > total / 2) o -= total
  if (o < -total / 2) o += total
  return o
}

const EDGE_LAYERS = [0, 1, 2, 3, 4] // capas del canto del vinilo (menos capas = menos trabajo, casi igual a la vista)
const SIDE_SCALE = 0.48 // los discos de los costados miden menos de la mitad que el del medio

// desfase estable por disco para que cada uno flote a su propio ritmo
function floatDelay(id) {
  let h = 0
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 1000
  return -(h / 1000) * 7
}

function Vinyl({ rec, offset, size, isMobile, spinRef, onClick }) {
  const [loaded, setLoaded] = useState(false)
  const a = Math.abs(offset)
  // el del medio grande y casi de frente; los de los costados chicos, más girados y un poco más arriba
  const scale = a === 0 ? 1 : SIDE_SCALE
  const x = offset * size * (isMobile ? 0.86 : 0.8)
  const y = a === 0 ? 0 : -size * 0.16
  const rotX = a === 0 ? 10 : 22
  const rotY = a === 0 ? -8 : -8 - offset * 46
  const rotZ = a === 0 ? -3 : -3 - offset * 8

  return (
    <div
      className={`disc ${a !== 0 ? 'side' : ''}`}
      onClick={onClick}
      style={{
        transform: `translate3d(${x}px,${y}px,${-a * 40}px) rotateX(${rotX}deg) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${scale})`,
        opacity: a <= 1 ? 1 : 0,
        zIndex: 10 - a,
        pointerEvents: a <= 1 ? 'auto' : 'none',
      }}
    >
      <div className="body" style={{ animationDelay: `${floatDelay(rec.id)}s` }}>
        {/* grosor del vinilo: capas apiladas hacia atrás */}
        {EDGE_LAYERS.map((i) => (
          <div
            key={i}
            className={`edge ${i === EDGE_LAYERS.length - 1 ? 'last' : ''}`}
            style={{ transform: `translateZ(${-(i + 1) * size * 0.0066}px)` }}
          />
        ))}
      <div className="face">
        <div className="spin" ref={spinRef}>
          <img src={rec.art} alt="" className={loaded ? 'on' : ''} onLoad={() => setLoaded(true)} />
          {/* textura de impresión: trama de puntos y papel, como si la tapa estuviera impresa */}
          <div className="print" />
          <div className="grooves" />
        </div>
        <div className="sheen" />
        <div className="hub" />
      </div>
      </div>
    </div>
  )
}

/**
 * Carrusel 3D de vinilos con la tapa del álbum.
 * El del medio gira mientras suena, con arranque y frenado suaves.
 */
export default function VinylCarousel({ stageRef, items, index, spinning, unlocked, onSelect, onToggle, onStart, onPrev, onNext, notes = [] }) {
  const [box, setBox] = useState({ w: 0, h: 0 })
  const spinEls = useRef(new Map())   // id → elemento que gira
  const angles = useRef(new Map())    // id → ángulo actual de cada disco
  const state = useRef({ speed: 0, target: 0, currentId: null })

  // medir el espacio disponible para calcular el tamaño de los discos
  useEffect(() => {
    const el = stageRef.current
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      setBox({ w: width, h: height })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [stageRef])

  useEffect(() => {
    state.current.target = spinning ? RPM_33 : 0
    state.current.currentId = items[index]?.id ?? null
  }, [spinning, items, index])

  // animación del giro
  useEffect(() => {
    let raf
    let last = performance.now()
    function loop(now) {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const s = state.current
      s.speed += (s.target - s.speed) * (s.target > s.speed ? 2.4 : 1.8) * dt
      const el = spinEls.current.get(s.currentId)
      if (el && s.speed > 0.05) { // con el disco quieto no hay nada que actualizar
        if (!angles.current.has(s.currentId)) angles.current.set(s.currentId, Math.random() * 360)
        const angle = (angles.current.get(s.currentId) + s.speed * dt) % 360
        angles.current.set(s.currentId, angle)
        el.style.transform = `rotate(${angle}deg)`
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  const isMobile = box.w < 700
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1200
  const size = Math.max(200, Math.min(box.h * 0.96, vw * (isMobile ? 0.8 : 0.46)))

  return (
    <main className="stage" ref={stageRef} style={{ '--d': `${size}px` }}>
      {items.map((rec, i) => {
        const offset = offsetOf(i, index, items.length)
        // solo existen los discos que se ven o que están por entrar (con 100 recomendaciones, son 5 y no 100)
        if (Math.abs(offset) > 2) return null
        return (
          <Vinyl
            key={rec.id}
            rec={rec}
            offset={offset}
            size={size}
            isMobile={isMobile}
            spinRef={(el) => {
              if (el) {
                spinEls.current.set(rec.id, el)
                if (!angles.current.has(rec.id)) {
                  const a = Math.random() * 360
                  angles.current.set(rec.id, a)
                  el.style.transform = `rotate(${a}deg)`
                }
              } else {
                spinEls.current.delete(rec.id)
              }
            }}
            onClick={() => (offset === 0 ? onToggle() : onSelect(i, Math.sign(offset)))}
          />
        )
      })}

      {items[index] && notes.length > 0 && (
        <div className="notes-layer">
          <DiscNotes notes={notes} songKey={items[index].id} />
        </div>
      )}

      {items.length > 1 && (
        <>
          <button className="side-arrow prev" onClick={onPrev} aria-label="Recomendación anterior">
            <svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="side-arrow next" onClick={onNext} aria-label="Recomendación siguiente">
            <svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </>
      )}

      {items.length > 0 && (
        <button className={`start ${unlocked ? 'hide' : ''}`} onClick={(e) => { e.stopPropagation(); onStart() }}>
          <svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z" fill="currentColor" /></svg>
          Tocá para escuchar
        </button>
      )}
    </main>
  )
}
