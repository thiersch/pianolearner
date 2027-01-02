/**
 * Keeps the app usable without internet. scripts/service-worker.ts puts `FILES` in front of this
 * code and writes the result to `sw.js` at the end of a build, so it can't import anything.
 *
 * `FILES` maps paths to hashes: `app` is stored on the first visit, `onDemand` once it is used.
 * The hash is part of the key in the cache. So unchanged files survive an update, and old and new
 * versions of a file can be there at the same time, while the old app is still open.
 */
const CACHE = 'sightread-files'
const PARALLEL_DOWNLOADS = 6
const ALL_FILES = { ...FILES.app, ...FILES.onDemand }

const scope = new URL('./', self.location.href)
const getUrl = (path) => new URL(path.split('/').map(encodeURIComponent).join('/'), scope).href
const getKey = (path) => `${getUrl(path)}?${new URLSearchParams({ hash: ALL_FILES[path] })}`

/** Fails if the server has another version of the file, e.g. in the middle of a deployment. */
async function download(path) {
  const response = await fetch(getUrl(path), {
    cache: 'no-cache',
    integrity: ALL_FILES[path],
  })
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`)
  return response
}

/** What was already stored stays, so the next attempt continues after a lost connection. */
async function storeApp() {
  const cache = await caches.open(CACHE)
  const stored = new Set((await cache.keys()).map((request) => request.url))
  const missing = Object.keys(FILES.app).filter((path) => !stored.has(getKey(path)))
  const work = async () => {
    for (let path = missing.pop(); path !== undefined; path = missing.pop()) {
      await cache.put(getKey(path), await download(path))
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, work))
}

async function removeOldFiles() {
  const cache = await caches.open(CACHE)
  const current = new Set(Object.keys(ALL_FILES).map(getKey))
  const old = (await cache.keys()).filter((request) => !current.has(request.url))
  await Promise.all(old.map((request) => cache.delete(request, { ignoreVary: true })))
}

/** The file to answer a request with, or null if that's up to the network. */
function getPath(request) {
  const url = new URL(request.url)
  // Ranges would need partial responses, which the cache can't give.
  if (request.method !== 'GET' || request.headers.has('range')) return null
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return null
  let path
  try {
    path = decodeURIComponent(url.pathname.slice(scope.pathname.length))
  } catch {
    return null
  }
  if (Object.hasOwn(ALL_FILES, path)) return path
  // All pages of the app are the same file.
  return request.mode === 'navigate' ? 'index.html' : null
}

async function respond(event, path) {
  const cache = await caches.open(CACHE)
  const stored = await cache.match(getKey(path), { ignoreVary: true })
  if (stored) return stored
  let response
  try {
    response = await download(path)
  } catch {
    return fetch(event.request)
  }
  // A full disk must not keep the file from being used.
  event.waitUntil(cache.put(getKey(path), response.clone()).catch(() => {}))
  return response
}

self.addEventListener('install', (event) => event.waitUntil(storeApp()))

self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      // An older version may have cleaned up while this one was waiting.
      await storeApp().catch(() => {})
      await removeOldFiles()
      await self.clients.claim()
    })(),
  ),
)

self.addEventListener('fetch', (event) => {
  const path = getPath(event.request)
  if (path !== null) event.respondWith(respond(event, path))
})

// The open pages need the files of the old version, so the user decides when to switch.
self.addEventListener('message', (event) => {
  if (event.data === 'activate') event.waitUntil(self.skipWaiting())
})
