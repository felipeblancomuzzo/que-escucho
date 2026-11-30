import { useEffect } from 'react'

/**
 * Profundidad que sigue al mouse: escribe --mx y --my (de -1 a 1) en el elemento.
 * Los discos se inclinan hacia el cursor, el brillo se mueve y el título se corre al revés.
 * Si no hay mouse (celular) o el mouse no se mueve, se mueve solo, muy lento.
 * Si el usuario pidió "reducir movimiento" en su sistema, no hace nada.
 */
export function useParallax(ref) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let targetX = 0, targetY = 0, x = 0, y = 0
    let lastMove = 0
    let raf

    function onMove(e) {
      targetX = (e.clientX / window.innerWidth) * 2 - 1
      targetY = (e.clientY / window.innerHeight) * 2 - 1
      lastMove = performance.now()
    }

    function loop(now) {
      // sin mouse por 3 segundos: deriva lenta para que nunca quede quieto
      if (now - lastMove > 3000) {
        const t = now / 1000
        targetX = Math.sin(t * 0.35) * 0.45
        targetY = Math.cos(t * 0.27) * 0.35
      }
      x += (targetX - x) * 0.06
      y += (targetY - y) * 0.06
      el.style.setProperty('--mx', x.toFixed(4))
      el.style.setProperty('--my', y.toFixed(4))
      raf = requestAnimationFrame(loop)
    }

    window.addEventListener('pointermove', onMove)
    raf = requestAnimationFrame(loop)
    return () => {
      window.removeEventListener('pointermove', onMove)
      cancelAnimationFrame(raf)
    }
  }, [ref])
}
