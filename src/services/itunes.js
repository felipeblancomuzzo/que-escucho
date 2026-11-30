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
