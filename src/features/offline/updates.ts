import { assetUrl } from '@/utils/assetUrl'
import { atom, getDefaultStore } from 'jotai'

const CHECK_INTERVAL_MS = 60 * 60 * 1000

/** A new version of the app that is downloaded and ready to take over. */
export const waitingVersionAtom = atom<ServiceWorker | null>(null)

let isStarted = false

/**
 * Stores the app for use without internet and looks for new versions. Only in a build, the
 * development server has no service worker.
 */
export function startOfflineSupport() {
  if (isStarted || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  isStarted = true
  // The page itself comes first, the downloads for later can wait.
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

async function register() {
  const container = navigator.serviceWorker
  // On the first visit the worker takes over as well, but the page is already up to date.
  let hasOldVersion = container.controller !== null
  container.addEventListener('controllerchange', () => {
    if (hasOldVersion) window.location.reload()
    hasOldVersion = true
  })

  try {
    const registration = await container.register(assetUrl('/sw.js'))
    watchForUpdates(registration)
  } catch (err) {
    console.error('The app will not work offline.', err)
  }

  // Browsers may delete the files and the progress if space is low, unless asked not to.
  // Only once the app is installed, because some browsers ask the user.
  if (window.matchMedia('(display-mode: standalone)').matches) {
    navigator.storage?.persist?.().catch(() => {})
  }
}

function watchForUpdates(registration: ServiceWorkerRegistration) {
  const store = getDefaultStore()
  const showWaiting = () => {
    // Without an active version this is the first one, which starts by itself.
    store.set(waitingVersionAtom, registration.active ? registration.waiting : null)
  }
  const watch = (worker: ServiceWorker | null) =>
    worker?.addEventListener('statechange', showWaiting)

  showWaiting()
  watch(registration.installing)
  registration.addEventListener('updatefound', () => watch(registration.installing))

  // Browsers check when a page is loaded, but an installed app can stay open for days.
  let lastCheck = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (Date.now() - lastCheck < CHECK_INTERVAL_MS) return
    lastCheck = Date.now()
    registration.update().catch(() => {}) // Offline
  })
}

/** All open tabs reload as soon as the new version has taken over. */
export function startNewVersion(worker: ServiceWorker) {
  worker.postMessage('activate')
}
