import { useEffect } from 'react'

const SIZE = 32 // la tapa se lee en 32x32 px: alcanza para sacar los colores y es instantáneo

// ---------- utilidades de color ----------

// luminancia relativa (0 = negro, 1 = blanco), la que usa la norma de accesibilidad WCAG
function luminance([r, g, b]) {
  const f = (c) => {
    c /= 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}

// contraste entre dos colores, de 1 (iguales) a 21 (negro y blanco)
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (l1 + 0.05) / (l2 + 0.05)
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
    h *= 60
  }
  return [h, s, l]
}

function hslToRgb([h, s, l]) {
  const k = (n) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0) * 255, f(8) * 255, f(4) * 255].map(Math.round)
}

const css = ([r, g, b]) => `rgb(${r} ${g} ${b})`
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

// ---------- paleta de la tapa ----------

// Lee la tapa en chiquito y agrupa los píxeles en colores parecidos.
// Devuelve la paleta ordenada de más a menos presente: [{ rgb, share }]
function readPalette(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = SIZE
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, SIZE, SIZE)
        const d = ctx.getImageData(0, 0, SIZE, SIZE).data
        const buckets = new Map()
        for (let i = 0; i < d.length; i += 4) {
          // 5 niveles por canal: agrupa tonos parecidos en un mismo "balde"
          const key = `${Math.round(d[i] / 64)},${Math.round(d[i + 1] / 64)},${Math.round(d[i + 2] / 64)}`
          const b = buckets.get(key) || { r: 0, g: 0, b: 0, n: 0 }
          b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; b.n++
          buckets.set(key, b)
        }
        const total = SIZE * SIZE
        const palette = [...buckets.values()]
          .map((b) => ({ rgb: [b.r / b.n, b.g / b.n, b.b / b.n].map(Math.round), share: b.n / total }))
          .sort((a, b) => b.share - a.share)
        resolve(palette)
      } catch {
        resolve(null) // la imagen no deja leer sus píxeles (CORS)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

// Qué parte de la tapa (de 0 a 1) se fundiría con este fondo: píxeles con poco contraste contra él.
// Como el título muestra la tapa adentro de las letras, esas partes "desaparecerían".
function blendRisk(bg, palette) {
  return palette.reduce((sum, p) => sum + (contrast(p.rgb, bg) < 1.9 ? p.share : 0), 0)
}

/**
 * Elige los colores de la página a partir de la paleta:
 * - bg: el tono del segundo color de la tapa (el más distinto del dominante), en una versión
 *   muy clara o muy oscura: la que menos se confunda con la tapa
 * - ink: negro o blanco, lo que mejor se lea sobre el fondo
 * - accent: el primer color de la tapa que se lea bien sobre el fondo
 */
function pickColors(palette) {
  const main = palette[0].rgb
  const candidates = palette.filter((p) => p.share >= 0.03).slice(0, 8)

  // el segundo color: el presente que más se diferencia del dominante
  let second = main
  let farthest = 0
  for (const { rgb } of candidates.slice(1)) {
    const d = dist(rgb, main)
    if (d > farthest) { farthest = d; second = rgb }
  }
  const [h, s2] = rgbToHsl(second)
  const sat = Math.max(0.18, Math.min(s2, 0.55))

  // probamos el tono del segundo color en versiones claras y oscuras, y nos quedamos con la
  // que menos se funde con la tapa (a igualdad, la primera: preferimos fondos claros)
  const options = [0.92, 0.86, 0.78, 0.2, 0.13, 0.08].map((l) => hslToRgb([h, sat, l]))
  let bg = options[0]
  let risk = Infinity
  for (const o of options) {
    const r = blendRisk(o, palette)
    if (r < risk - 0.02) { risk = r; bg = o }
  }

  const ink = contrast(bg, [17, 17, 17]) >= contrast(bg, [245, 243, 238]) ? [17, 17, 17] : [245, 243, 238]

  // acento: el primer color de la tapa que se lea bien sobre el fondo; si ninguno, se aclara u oscurece
  let accent = candidates.map((p) => p.rgb).find((c) => contrast(c, bg) >= 3)
  if (!accent) {
    const [mh, ms] = rgbToHsl(main)
    accent = hslToRgb([mh, Math.max(ms, 0.5), luminance(bg) > 0.4 ? 0.3 : 0.75])
  }
  return { bg, ink, accent, risk }
}

/**
 * Aplica los colores de la tapa a toda la página: --bg (fondo), --ink (textos chicos y bordes)
 * y --accent (artista, ícono). El título muestra la tapa adentro de las letras, así que el fondo
 * se elige para contrastar con el color dominante de la tapa.
 * Primero intenta leer la tapa directo; si iTunes no lo permite, usa una copia chiquita
 * a través de wsrv.nl (un servicio gratuito de imágenes que sí lo permite).
 */
export function useAlbumColor(imageUrl) {
  useEffect(() => {
    if (!imageUrl) return
    let cancelled = false

    ;(async () => {
      let palette = await readPalette(imageUrl)
      if (!palette && !imageUrl.startsWith('data:')) {
        palette = await readPalette(`https://wsrv.nl/?url=${encodeURIComponent(imageUrl)}&w=${SIZE}&h=${SIZE}`)
      }
      if (cancelled || !palette?.length) return
      const { bg, ink, accent, risk } = pickColors(palette)
      // si con el mejor fondo igual se perdería una parte visible de la tapa (más del 8%, como en
      // las tapas en blanco y negro), el título va en color liso en vez de con la imagen adentro.
      // Las tapas que quedan bien rondan entre 0% y 3%.
      document.documentElement.dataset.titleMode = risk > 0.08 ? 'solid' : 'image'
      const root = document.documentElement.style
      root.setProperty('--bg', css(bg))
      root.setProperty('--ink', css(ink))
      root.setProperty('--accent', css(accent))
    })()

    return () => { cancelled = true }
  }, [imageUrl])
}
