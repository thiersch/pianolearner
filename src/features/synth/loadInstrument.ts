import { assetUrl } from '@/utils/assetUrl'
import { InstrumentName, SoundFont } from './types'
import { decodeSoundfont } from './utils'

export const soundfonts: { [key in InstrumentName]?: SoundFont } = {}
const downloading: { [key in InstrumentName]?: Promise<void> } = {}

/** Resolves even if the download fails. The instrument is then missing in `soundfonts`. */
export async function loadInstrument(instrument: InstrumentName): Promise<void> {
  if (soundfonts[instrument]) {
    return
  }
  downloading[instrument] ??= download(instrument).finally(() => delete downloading[instrument])
  return downloading[instrument]
}

async function download(instrument: InstrumentName) {
  const soundfontDir = instrument === 'acoustic_grand_piano' ? 'SalC5Light2' : 'FluidR3_GM'
  try {
    // Written by scripts/download-soundfonts.ts.
    const response = await fetch(assetUrl(`/soundfonts/${soundfontDir}/${instrument}.json`))
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    soundfonts[instrument] = await decodeSoundfont(await response.json())
  } catch (err) {
    console.error(`Error fetching soundfont for: ${instrument}`, err)
  }
}
