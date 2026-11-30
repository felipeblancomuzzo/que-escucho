import { useEffect } from 'react'

function rgbToHsl(r, g, b) {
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

// Lee los píxeles de una imagen chiquita (24x24) y devuelve el color dominante en HSL.
// Si el servidor de la imagen no permite leerla (CORS), devuelve null.
function sample(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = canvas.height = 24
        const ctx = canvas.getContext('2d')
        ctx.drawImage(img, 0, 0, 24, 24)
        const d = ctx.getImageData(0, 0, 24, 24).data
        let r = 0, g = 0, b = 0, n = 0
        for (let i = 0; i < d.length; i += 4) {
          // le damos más peso a los píxeles con color que a los grises
          const w = (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 255 + 0.03
          r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w
        }
        resolve(rgbToHsl(r / n, g / n, b / n))
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = url
  })
}

/**
 * Saca el color dominante de la tapa y lo aplica a toda la página:
 * --accent para el título/artista y --bg para un fondo suave del mismo tono.
 * Primero prueba leer la tapa directo; si iTunes no lo permite, usa una copia
 * chiquita a través de wsrv.nl (un servicio gratuito de imágenes que sí lo permite).
 */
export function useAlbumColor(imageUrl) {
  useEffect(() => {
    if (!imageUrl) return
    let cancelled = false

    ;(async () => {
      let hsl = await sample(imageUrl)
      if (!hsl && !imageUrl.startsWith('data:')) {
        hsl = await sample(`https://wsrv.nl/?url=${encodeURIComponent(imageUrl)}&w=24&h=24`)
      }
      if (cancelled || !hsl) return
      const [h, s, l] = hsl
      // tapas muy claras: la imagen adentro de las letras no se leería sobre el fondo blanco
      document.documentElement.dataset.artLight = l > 0.78 ? '1' : '0'
      const gray = s < 0.12
      const hue = h.toFixed(0)
      const sat = Math.max(45, Math.min(72, s * 100)).toFixed(0)
      const root = document.documentElement.style
      root.setProperty('--accent', gray ? 'hsl(30 6% 30%)' : `hsl(${hue} ${sat}% 52%)`)
      root.setProperty('--bg', gray ? '#f8f7f4' : `hsl(${hue} 35% 97%)`)  // casi blanco, apenas teñido
    })()

    return () => { cancelled = true }
  }, [imageUrl])
}
