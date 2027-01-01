import type { VerovioToolkit } from 'verovio/esm'

let toolkitPromise: Promise<VerovioToolkit> | undefined

// Verovio weighs several megabytes, so it's only loaded once somebody opens the score.
function getToolkit(): Promise<VerovioToolkit> {
  toolkitPromise ??= Promise.all([import('verovio/wasm'), import('verovio/esm')])
    .then(async ([{ default: createModule }, { VerovioToolkit }]) => {
      return new VerovioToolkit(await createModule())
    })
    .catch((error) => {
      toolkitPromise = undefined
      throw error
    })
  return toolkitPromise
}

const SCALE = 50

/** Engraves MusicXML as SVG pages which are `width` pixels wide. */
export async function engrave(xml: string, width: number): Promise<string[]> {
  const toolkit = await getToolkit()
  toolkit.setOptions({
    scale: SCALE,
    pageWidth: Math.max(600, Math.floor((width * 100) / SCALE)),
    pageHeight: 60000,
    adjustPageHeight: true,
    breaks: 'auto',
    header: 'none',
    footer: 'none',
    svgAdditionalAttribute: ['fing@startid'],
  })
  if (!toolkit.loadData(xml)) {
    throw new Error('Could not engrave this song')
  }
  return Array.from({ length: toolkit.getPageCount() }, (_, i) => toolkit.renderToSVG(i + 1))
}
