import { sustainPedalAtom } from '@/features/midi'
import { getSynth, getSynthStub, InstrumentName, Synth } from '@/features/synth'
import { getDefaultStore } from 'jotai'
import { useEffect, useMemo, useState } from 'react'
import { KeySound } from './key-sound'

export function useSynth(instrument: InstrumentName): {
  loading: boolean
  error: boolean
  synth: Synth
} {
  const [loadError, setLoadError] = useState({ loading: true, error: false })

  useEffect(() => {
    let cancelled = false
    setLoadError({ loading: true, error: false })
    getSynth(instrument)
      .then(() => {
        if (!cancelled) {
          setLoadError({ loading: false, error: false })
        }
      })
      .catch((err) => {
        if (cancelled) {
          return
        }
        console.error(`Could not load synth. Error: ${err}`)
        setLoadError({ loading: false, error: true })
      })
    return () => {
      cancelled = true
    }
  }, [instrument])

  // Only the synth that plays a note can stop it, so it has to stay the same.
  const synth = useMemo(() => getSynthStub(instrument), [instrument])
  return { ...loadError, synth }
}

/** For the keys of the user, with the sustain pedal. Nothing goes on sounding after leaving the page. */
export function useKeySound(synth: Synth): KeySound {
  const sound = useMemo(() => new KeySound(synth), [synth])
  useEffect(() => {
    const store = getDefaultStore()
    const updatePedal = () => sound.setPedal(store.get(sustainPedalAtom))
    updatePedal()
    const unsubscribe = store.sub(sustainPedalAtom, updatePedal)
    return () => {
      unsubscribe()
      sound.stopAll()
    }
  }, [sound])
  return sound
}
