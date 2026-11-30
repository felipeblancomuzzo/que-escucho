# Qué escucho

Sitio donde la gente recomienda canciones con una nota breve: por qué la recomienda o para qué momento es.
Las recomendaciones se ven como vinilos con la tapa del álbum, en un carrusel 3D, y de cada una suena una preview de ~30 segundos.

## Stack
- React + Vite
- iTunes Search API (gratis, sin clave) para buscar canciones, tapas y previews
- GitHub Actions + GitHub Pages para publicar

## Correrlo en tu compu
```bash
npm install
npm run dev
```
Abrí la URL que muestra la terminal (termina en `/que-escucho/`).

## Publicarlo
1. En GitHub: **Settings → Pages → Source: GitHub Actions** (una sola vez).
2. Cada `git push` a `main` publica solo el sitio en `https://felipeblancomuzzo.github.io/que-escucho/`.

## Estructura
```
src/
  App.jsx                      estado general: lista, canción actual, filtros, audio
  components/
    Header.jsx                 logo, filtros por comunidad, botón Recomendar
    VinylCarousel.jsx          carrusel 3D de vinilos (gira el del medio)
    Controls.jsx               contador, ← pausa →, momento
    SongTitle.jsx              título gigante con animación letra por letra
    RecommendationInfo.jsx     por qué la recomienda, comunidad, artista
    RecommendSheet.jsx         panel para recomendar una canción
    Toast.jsx                  avisos cortos
  hooks/
    usePreviewPlayer.js        audio de la preview con fundidos
    useAlbumColor.js           color de la tapa → color de la página
    useNavigationInput.js      teclado, ruedita/trackpad y swipe
    useDelayedSwap.js          transición de salida/entrada de textos
  services/itunes.js           búsqueda en iTunes
  data/seed.js                 comunidades y recomendaciones de ejemplo
  styles/global.css            estilos
```

## Controles
Flechas ← →, swipe, ruedita o trackpad para cambiar de canción. Espacio para pausar.

## Próximos pasos
- Backend (por ejemplo Supabase) para usuarios, comunidades y recomendaciones compartidas
- Las recomendaciones propias hoy se guardan solo en el navegador (localStorage)
