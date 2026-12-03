import { useEffect } from 'react'

/**
 * Profundidad que sigue al mouse: escribe --mx y --my (de -1 a 1) en el elemento.
 * Los discos se inclinan hacia el cursor y el brillo se mueve.
 *
 * Optimizado: solo trabaja mientras el mouse se mueve (cuando llega a su lugar, se detiene),
 * escribe las variables solo en el escenario de los discos (no en toda la página)
 * y no hace nada en pantallas táctiles ni si el sistema pide reducir el movimiento.
 */
export function useParallax(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return // celulares y tablets: sin parallax

    let targetX = 0, targetY = 0, x = 0, y = 0
    let raf = 0

    function step() {
      x += (targetX - x) * 0.12
      y += (targetY - y) * 0.12
      el.style.setProperty('--mx', x.toFixed(3))
      el.style.setProperty('--my', y.toFixed(3))
      // seguimos animando solo hasta llegar (casi) al destino
      raf = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002 ? requestAnimationFrame(step) : 0
    }

    function onMove(e) {
      targetX = (e.clientX / window.innerWidth) * 2 - 1
      targetY = (e.clientY / window.innerHeight) * 2 - 1
      if (!raf) raf = requestAnimationFrame(step)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref])
}
