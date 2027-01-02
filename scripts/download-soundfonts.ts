import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { convertSoundfont, readTar, SOUNDFONT_FORMAT } from './soundfonts'

const DEST = join(process.cwd(), 'public', 'soundfonts')
const VERSION_FILE = join(DEST, '.version')

interface Font {
  name: string
  url: string
  sha256: string
}

const FONTS: Font[] = [
  {
    name: 'FluidR3_GM',
    url: 'https://github.com/sightread/soundfonts/releases/download/fluidr3_gm-v1.2.0/FluidR3_GM-mp3-js-v1.2.0.tar.gz',
    sha256: '772cd0b9a216c6bebef2632c7188b54fbe0d00a0bc7b90d6191e0552bf9193b6',
  },
  {
    name: 'SalC5Light2',
    url: 'https://github.com/sightread/soundfonts/releases/download/salc5light2-v1.2.0/SalC5Light2-mp3-js-v1.2.0.tar.gz',
    sha256: 'e66444f44094fcaa364d22319840772d099d54a014d5a784c9df4e9f6d7dc175',
  },
]

const VERSION: Record<string, string> = {
  format: SOUNDFONT_FORMAT,
  ...Object.fromEntries(FONTS.map((font) => [font.name, font.sha256])),
}

function readVersionFile(): Record<string, string> | null {
  try {
    return JSON.parse(readFileSync(VERSION_FILE, 'utf-8'))
  } catch {
    return null
  }
}

function isUpToDate(): boolean {
  const version = readVersionFile()
  return !!version && Object.entries(VERSION).every(([key, value]) => version[key] === value)
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function renderProgressBar(current: number, total: number): string {
  const pct = total > 0 ? current / total : 0
  const width = 30
  const filled = Math.round(pct * width)
  const bar =
    '='.repeat(filled) + (filled < width ? '>' : '') + ' '.repeat(Math.max(0, width - filled - 1))
  const pctStr = `${Math.round(pct * 100)}%`
  return `[${bar}] ${pctStr}  ${formatBytes(current)} / ${formatBytes(total)}`
}

async function download(font: Font): Promise<Buffer> {
  process.stdout.write(`  Downloading ${font.name}...\n`)
  const resp = await fetch(font.url)
  if (!resp.ok) throw new Error(`HTTP ${resp.status} for ${font.url}`)

  const total = Number(resp.headers.get('content-length') ?? 0)
  const reader = resp.body!.getReader()
  const chunks: Uint8Array[] = []
  let received = 0

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    received += value.length
    process.stdout.write(`\r  ${renderProgressBar(received, total)}`)
  }
  process.stdout.write('\n')

  const archive = Buffer.concat(chunks)
  const actual = createHash('sha256').update(archive).digest('hex')
  if (actual !== font.sha256) {
    throw new Error(`Checksum mismatch for ${font.name}: expected ${font.sha256}, got ${actual}`)
  }
  return archive
}

/**
 * Writes one JSON file per instrument. The archives contain scripts, which virus scanners like to
 * mistake for malware, so they are only unpacked in memory and never reach the disk.
 */
function install(font: Font, archive: Buffer) {
  process.stdout.write(`  Converting ${font.name}...\n`)
  const dir = join(DEST, font.name)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })

  let instruments = 0
  let hasLicense = false
  for (const { path, data } of readTar(gunzipSync(archive))) {
    const file = basename(path)
    const instrument = file.match(/^(\w+)-mp3\.js$/)?.[1]
    if (instrument) {
      const notes = convertSoundfont(instrument, data.toString('utf-8'))
      writeFileSync(join(dir, `${instrument}.json`), JSON.stringify(notes))
      instruments++
    } else if (file === 'LICENSE.md') {
      writeFileSync(join(dir, file), data)
      hasLicense = true
    }
  }
  if (!instruments || !hasLicense) {
    throw new Error(`Instruments or LICENSE.md are missing in the archive of ${font.name}`)
  }
  process.stdout.write(`  Done: ${font.name}, ${instruments} instruments\n`)
}

async function main() {
  if (isUpToDate()) {
    return
  }

  process.stdout.write('Downloading soundfonts...\n')
  for (const font of FONTS) {
    const archive = await download(font)
    // From here on the files are incomplete, until the version is written again.
    rmSync(VERSION_FILE, { force: true })
    install(font, archive)
  }
  writeFileSync(VERSION_FILE, JSON.stringify(VERSION, null, 2) + '\n')

  process.stdout.write('All soundfonts ready.\n')
}

await main()
