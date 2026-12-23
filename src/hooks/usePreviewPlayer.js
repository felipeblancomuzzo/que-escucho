import { useCallback, useEffect, useRef, useState } from 'react'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

// Sube o baja el volumen de a poco (en iOS el volumen no se puede cambiar: ahí solo corta).
// `to` puede ser una función, para seguir el volumen elegido aunque lo muevan durante el fundido.
function fade(audio, to, ms) {
  return new Promise((resolve) => {
    const from = audio.volume
    const start = performance.now()
    function step(now) {
      const k = Math.min(1, (now - start) / ms)
      const target = typeof to === 'function' ? to() : to
      try { audio.volume = from + (target - from) * k } catch { /* iOS */ }
      if (k < 1) requestAnimationFrame(step)
      else resolve()
    }
    requestAnimationFrame(step)
  })
}

/**
 * Maneja la preview de 30 s: cambio de tema con fundido, play/pausa y aviso al terminar.
 * onEnded se llama cuando termina la preview (lo usamos para pasar a la siguiente).
 */
const VOLUME_KEY = 'qe_volume'
function loadVolume() {
  try {
    const v = parseFloat(localStorage.getItem(VOLUME_KEY))
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.8
  } catch { return 0.8 }
}

// En iPhone/iPad el volumen del audio no se puede cambiar desde la página (siempre queda en 1):
// ahí solo se puede silenciar, y el volumen se maneja con los botones del teléfono.
export const CAN_SET_VOLUME = (() => {
  try {
    const a = new Audio()
    a.volume = 0.5
    return Math.abs(a.volume - 0.5) < 0.01
  } catch { return false }
})()

export function usePreviewPlayer(onEnded) {
  const audioRef = useRef(null)
  const [volume, setVolumeState] = useState(loadVolume)
  const volumeRef = useRef(volume)
  const seqRef = useRef(0)            // invalida cambios de tema viejos si el usuario navega rápido
  const onEndedRef = useRef(onEnded)
  const [isPlaying, setIsPlaying] = useState(false)

  if (audioRef.current === null) {
    audioRef.current = new Audio()
    if (!CAN_SET_VOLUME) audioRef.current.muted = volume === 0
  }

  useEffect(() => {
    onEndedRef.current = onEnded
  })

  useEffect(() => {
    const audio = audioRef.current
    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)
    const handleEnded = () => onEndedRef.current?.()
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)
    return () => {
      audio.pause()
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [])

  const play = useCallback(async () => {
    const audio = audioRef.current
    if (!audio.src) return false
    try {
      audio.volume = 0
      await audio.play()
      fade(audio, () => volumeRef.current, 600)
      return true
    } catch {
      return false
    }
  }, [])

  const pause = useCallback(async () => {
    const audio = audioRef.current
    if (audio.paused) return
    const seq = seqRef.current
    await fade(audio, 0, 250)
    if (seq === seqRef.current) audio.pause()
  }, [])

  /**
   * Cambia de tema a mitad de la transición visual.
   * shouldPlay es una función para leer el estado más nuevo (si el usuario ya habilitó el sonido).
   * Devuelve true/false según si pudo reproducir, o undefined si quedó cancelado.
   * gap/settle: esperas en ms (en la lista de temas de un disco usamos esperas cortas, para que responda al toque).
   */
  const changeTrack = useCallback(async (url, shouldPlay, { gap = 650, settle = 250 } = {}) => {
    const audio = audioRef.current
    const seq = ++seqRef.current
    // con gap y settle en 0 no hay esperas: el play() ocurre dentro del mismo toque
    // (los celulares, sobre todo iPhone, solo dejan sonar audio si arranca directo desde un toque)
    if (gap) {
      if (!audio.paused) fade(audio, 0, Math.min(300, gap))
      await wait(gap)
      if (seq !== seqRef.current) return undefined
    }
    audio.pause()
    audio.src = url
    audio.load()
    if (settle) {
      await wait(settle)
      if (seq !== seqRef.current) return undefined
    }
    if (!shouldPlay()) return undefined
    return play()
  }, [play])

  // volumen elegido por el usuario (0 a 1), se recuerda en este navegador
  const setVolume = useCallback((v) => {
    volumeRef.current = v
    setVolumeState(v)
    const audio = audioRef.current
    if (!CAN_SET_VOLUME) audio.muted = v === 0 // iPhone: solo silenciar o no
    else if (!audio.paused) {
      try { audio.volume = v } catch { /* por las dudas */ }
    }
    try { localStorage.setItem(VOLUME_KEY, String(v)) } catch { /* sin storage */ }
  }, [])

  // cuánto se escuchó de la preview actual, en milisegundos
  const getPosition = useCallback(() => (audioRef.current?.currentTime || 0) * 1000, [])

  return { isPlaying, play, pause, changeTrack, volume, setVolume, getPosition }
}
