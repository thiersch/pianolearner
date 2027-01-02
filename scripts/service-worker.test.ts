import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, beforeEach, describe, expect, test } from 'bun:test'
import { createServiceWorker, findFiles } from './service-worker'

const dir = mkdtempSync(join(tmpdir(), 'service-worker-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

const BASE = 'https://example.com/app/'
const BANJO = 'soundfonts/FluidR3_GM/banjo.json'
const SONG = 'music/songs/a b.mid'

/** What the server has, and what was downloaded from it. */
let server: Record<string, string>
let downloads: string[]
let isOnline: boolean
let cached: Map<string, Response>

beforeEach(() => {
  server = {
    'index.html': 'page 1',
    'assets/app-1.js': 'code 1',
    [SONG]: 'song',
    [BANJO]: 'sound',
    'robots.txt': 'robots',
  }
  downloads = []
  isOnline = true
  cached = new Map()
})

const caches = {
  open: async () => ({
    keys: async () => [...cached.keys()].map((url) => ({ url })),
    match: async (key: string) => cached.get(key)?.clone(),
    put: async (key: string, response: Response) => void cached.set(key, response),
    delete: async (request: { url: string }) => cached.delete(request.url),
  }),
}

async function fetchFake(input: string | { url: string }, init?: { integrity?: string }) {
  if (!isOnline) throw new TypeError('offline')
  const url = typeof input === 'string' ? input : input.url
  const path = decodeURIComponent(new URL(url).pathname.slice('/app/'.length)) || 'index.html'
  const content = server[path]
  if (content === undefined) return new Response('', { status: 404 })
  const hash = new Bun.CryptoHasher('sha256').update(content).digest('base64')
  if (init?.integrity && init.integrity !== `sha256-${hash}`) throw new TypeError('integrity')
  downloads.push(path)
  return new Response(content)
}

/** Builds what is on the server right now. */
function build() {
  rmSync(dir, { recursive: true, force: true })
  for (const [path, content] of Object.entries(server)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), content)
  }
  const listeners: Record<string, (event: any) => void> = {}
  const self = {
    location: { href: `${BASE}sw.js` },
    clients: { claim: async () => {} },
    addEventListener: (type: string, listener: any) => (listeners[type] = listener),
  }
  const code = createServiceWorker(findFiles(dir))
  new Function('self', 'caches', 'fetch', code)(self, caches, fetchFake)

  const run = async (type: string, event = {}) => {
    const work: Promise<unknown>[] = []
    let response: Promise<Response> | undefined
    listeners[type]({
      ...event,
      waitUntil: (promise: Promise<unknown>) => work.push(promise),
      respondWith: (promise: Promise<Response>) => (response = promise),
    })
    const result = await response
    await Promise.all(work)
    return result
  }
  return {
    install: () => run('install'),
    activate: () => run('activate'),
    /** The content, or undefined if the browser has to handle it. */
    get: async (path: string, request: { mode?: string; headers?: HeadersInit } = {}) => {
      const response = await run('fetch', {
        request: {
          url: new URL(path, BASE).href,
          method: 'GET',
          mode: request.mode ?? 'cors',
          headers: new Headers(request.headers),
        },
      })
      return response?.text()
    },
  }
}

describe('service worker', () => {
  test('sorts the files', () => {
    build()
    const { app, onDemand } = findFiles(dir)
    expect(Object.keys(app)).toEqual(['assets/app-1.js', 'index.html', SONG])
    expect(Object.keys(onDemand)).toEqual([BANJO])
  })

  test('works offline after the first visit', async () => {
    const worker = build()
    await worker.install()
    await worker.activate()
    isOnline = false
    expect(await worker.get('play?id=1', { mode: 'navigate' })).toBe('page 1')
    expect(await worker.get('', { mode: 'navigate' })).toBe('page 1')
    expect(await worker.get('assets/app-1.js')).toBe('code 1')
    expect(await worker.get(SONG)).toBe('song')
    await expect(worker.get(BANJO)).rejects.toThrow()
  })

  test('stores other instruments once they are used', async () => {
    const worker = build()
    await worker.install()
    expect(downloads).not.toContain(BANJO)
    expect(await worker.get(BANJO)).toBe('sound')
    isOnline = false
    expect(await worker.get(BANJO)).toBe('sound')
  })

  test('leaves everything else to the browser', async () => {
    const worker = build()
    expect(await worker.get('robots.txt')).toBeUndefined()
    expect(await worker.get('https://example.com/other/index.html')).toBeUndefined()
    expect(await worker.get('https://example.org/app/index.html')).toBeUndefined()
    expect(await worker.get('assets/app-1.js', { headers: { range: 'bytes=0-1' } })).toBeUndefined()
  })

  test('an update downloads only what changed and keeps the old app running', async () => {
    const old = build()
    await old.install()
    await old.activate()
    await old.get(BANJO)

    delete server['assets/app-1.js']
    server['index.html'] = 'page 2'
    server['assets/app-2.js'] = 'code 2'
    const next = build()
    downloads = []
    await next.install()
    expect(downloads.sort()).toEqual(['assets/app-2.js', 'index.html'])
    expect(await old.get('', { mode: 'navigate' })).toBe('page 1')
    expect(await old.get('assets/app-1.js')).toBe('code 1')

    await next.activate()
    isOnline = false
    expect(await next.get('', { mode: 'navigate' })).toBe('page 2')
    expect(await next.get(BANJO)).toBe('sound')
    expect([...cached.keys()].filter((key) => key.includes('app-1'))).toEqual([])
  })

  test('does not mix versions and continues a failed download', async () => {
    const worker = build()
    server['index.html'] = 'page 2'
    await expect(worker.install()).rejects.toThrow()
    expect(await worker.get('', { mode: 'navigate' })).toBe('page 2')
    expect([...cached.keys()].filter((key) => key.includes('index.html'))).toEqual([])

    server['index.html'] = 'page 1'
    downloads = []
    await worker.install()
    expect(downloads).toEqual(['index.html'])
  })
})
