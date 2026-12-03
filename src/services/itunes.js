// Búsqueda de canciones en la iTunes Search API.
// Usamos JSONP porque la API no siempre devuelve encabezados CORS para fetch().
// Cada resultado trae tapa, género y una preview de ~30 segundos.

function jsonp(url, timeout = 9000) {
  return new Promise((resolve, reject) => {
    const callbackName = `itunes_cb_${Math.random().toString(36).slice(2)}`
    const script = document.createElement('script')
    const timer = setTimeout(() => {
      cleanup()
      reject(new Error('timeout'))
    }, timeout)

    function cleanup() {
      clearTimeout(timer)
      delete window[callbackName]
      script.remove()
    }

    window[callbackName] = (data) => {
      cleanup()
      resolve(data)
    }
    script.onerror = () => {
      cleanup()
      reject(new Error('network'))
    }
    script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${callbackName}`
    document.head.appendChild(script)
  })
}

export async function searchSongs(term, limit = 8) {
  const params = new URLSearchParams({ term, entity: 'song', limit: String(limit), country: 'AR' })
  const data = await jsonp(`https://itunes.apple.com/search?${params}`)

  return (data.results || [])
    .filter((r) => r.previewUrl)
    .map((r) => ({
      trackId: String(r.trackId),
      title: r.trackName,
      artist: r.artistName,
      album: r.collectionName,
      genre: r.primaryGenreName,
      year: r.releaseDate ? r.releaseDate.slice(0, 4) : null,
      durationMs: r.trackTimeMillis ?? null,
      preview: r.previewUrl,
      art: (r.artworkUrl100 || '').replace('100x100bb', '600x600bb'),
      thumb: r.artworkUrl100,
    }))
}

const big = (url) => (url || '').replace('100x100bb', '600x600bb')

// ---------- Discos (etapa 3) ----------

/** Busca discos enteros (sin singles ni EPs de un solo tema) */
export async function searchAlbums(term, limit = 10) {
  const params = new URLSearchParams({ term, entity: 'album', limit: String(limit + 6), country: 'AR' })
  const data = await jsonp(`https://itunes.apple.com/search?${params}`)
  return (data.results || [])
    .filter((r) => r.collectionId && (r.trackCount || 0) >= 3)
    .slice(0, limit)
    .map((r) => ({
      collectionId: String(r.collectionId),
      title: r.collectionName,
      artist: r.artistName,
      genre: r.primaryGenreName,
      year: r.releaseDate ? r.releaseDate.slice(0, 4) : null,
      art: big(r.artworkUrl100),
      thumb: r.artworkUrl100,
      trackCount: r.trackCount,
    }))
}

/** Los temas de un disco, en orden, cada uno con su preview de ~30 s (si iTunes la tiene) */
export async function fetchAlbumTracks(collectionId) {
  const params = new URLSearchParams({ id: collectionId, entity: 'song', country: 'AR', limit: '200' })
  const data = await jsonp(`https://itunes.apple.com/lookup?${params}`)
  return (data.results || [])
    .filter((r) => r.wrapperType === 'track' && r.kind === 'song')
    .sort((a, b) => (a.discNumber - b.discNumber) || (a.trackNumber - b.trackNumber))
    .map((r) => ({
      trackId: String(r.trackId),
      title: r.trackName,
      number: r.trackNumber,
      disc: r.discNumber,
      durationMs: r.trackTimeMillis,
      preview: r.previewUrl || null,
    }))
}
