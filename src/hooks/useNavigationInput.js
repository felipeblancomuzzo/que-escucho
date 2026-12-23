import { useEffect, useRef } from 'react'

/**
 * Teclado (← → y espacio), ruedita/trackpad y swipe para cambiar de canción.
 * `enabled` en false (por ejemplo con el panel de recomendar abierto) apaga todo.
 */
export function useNavigationInput({ stageRef, enabled, onNext, onPrev, onToggle, wheel = true }) {
  const handlers = useRef({ onNext, onPrev, onToggle })
  useEffect(() => {
    handlers.current = { onNext, onPrev, onToggle }
  })

  // teclado
  useEffect(() => {
    if (!enabled) return
    function onKey(e) {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return
      if (e.key === 'ArrowRight') { e.preventDefault(); handlers.current.onNext() }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); handlers.current.onPrev() }
      else if (e.key === ' ') { e.preventDefault(); handlers.current.onToggle() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])

  // ruedita o trackpad, con freno para no saltar varias canciones de golpe
  useEffect(() => {
    if (!enabled || !wheel) return // en páginas que se scrollean (Discos), la ruedita es para bajar
    let lockUntil = 0
    let acc = 0
    function onWheel(e) {
      e.preventDefault()
      const now = Date.now()
      if (now < lockUntil) return
      acc += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (Math.abs(acc) > 60) {
        const dir = acc > 0 ? 1 : -1
        acc = 0
        lockUntil = now + 1000
        if (dir > 0) handlers.current.onNext()
        else handlers.current.onPrev()
      }
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [enabled, wheel])

  // swipe en el celular
  useEffect(() => {
    const el = stageRef.current
    if (!enabled || !el) return
    let startX = null
    let startY = null
    function onStart(e) {
      startX = e.touches[0].clientX
      startY = e.touches[0].clientY
    }
    function onEnd(e) {
      if (startX === null) return
      const dx = e.changedTouches[0].clientX - startX
      const dy = e.changedTouches[0].clientY - startY
      startX = null
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (dx < 0) handlers.current.onNext()
        else handlers.current.onPrev()
      }
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchend', onEnd)
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchend', onEnd)
    }
  }, [enabled, stageRef])
}
