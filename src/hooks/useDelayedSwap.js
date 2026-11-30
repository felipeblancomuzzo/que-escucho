import { useEffect, useState } from 'react'

/**
 * Para transiciones de salida/entrada: cuando cambia `value`,
 * primero marca `isOut` (se desvanece lo viejo) y después de `outMs` muestra lo nuevo.
 */
export function useDelayedSwap(value, outMs = 380) {
  const [shown, setShown] = useState(value)
  const [isOut, setIsOut] = useState(false)

  useEffect(() => {
    if (value === shown) return
    setIsOut(true)
    const t = setTimeout(() => {
      setShown(value)
      setIsOut(false)
    }, outMs)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, outMs])

  return [shown, isOut]
}
