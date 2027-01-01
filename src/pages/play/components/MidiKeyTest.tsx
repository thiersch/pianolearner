import {
  connectMidi,
  enabledInputIdsAtom,
  midiInputsAtom,
  midiMonitorAtom,
  midiStatusAtom,
} from '@/features/midi'
import { getKey, getOctave } from '@/features/theory'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'

const noteName = (note: number) => `${getKey(note)}${getOctave(note)}`

type Result = { tone: 'ok' | 'waiting' | 'problem'; title: string; help?: string }

const TONE_CLASSES: Record<Result['tone'], string> = {
  ok: 'bg-emerald-400',
  waiting: 'bg-amber-400',
  problem: 'bg-red-400',
}

/** Shows whether key presses of a connected MIDI keyboard reach the app, and if not, why. */
export function MidiKeyTest() {
  const result = useTestResult()
  const inputs = useAtomValue(midiInputsAtom)
  const { heldNotes } = useAtomValue(midiMonitorAtom)

  return (
    <div className="rounded-lg border border-white/10 bg-black/20 p-3 text-white">
      <div className="flex items-start gap-3" role="status">
        <span
          className={clsx('mt-1.5 size-2.5 shrink-0 rounded-full', TONE_CLASSES[result.tone])}
        />
        <div className="min-w-0">
          <p className="text-sm font-medium">{result.title}</p>
          {result.help && <p className="mt-1 text-xs text-gray-400">{result.help}</p>}
        </div>
      </div>
      <div className="mt-3 flex min-h-7 flex-wrap items-center gap-1">
        {[...heldNotes]
          .sort((a, b) => a - b)
          .map((note) => (
            <span key={note} className="rounded bg-violet-600 px-2 py-1 text-xs font-bold">
              {noteName(note)}
            </span>
          ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs text-gray-500">
          {inputs.map((input) => input.name).join(', ') || 'No device'}
        </span>
        <button
          type="button"
          className="shrink-0 rounded-md border border-[#3a3444] px-2 py-1 text-xs text-gray-300 hover:text-white"
          onClick={connectMidi}
        >
          Search again
        </button>
      </div>
    </div>
  )
}

function useTestResult(): Result {
  const status = useAtomValue(midiStatusAtom)
  const inputs = useAtomValue(midiInputsAtom)
  const enabledIds = useAtomValue(enabledInputIdsAtom)
  const { lastKey, keyCount, otherSignal } = useAtomValue(midiMonitorAtom)

  if (status === 'unsupported') {
    return {
      tone: 'problem',
      title: 'This browser cannot use MIDI keyboards here',
      help: 'Open the app in Chrome or Edge, via https or localhost.',
    }
  }
  if (status === 'blocked') {
    return {
      tone: 'problem',
      title: 'The browser did not allow MIDI access',
      help: 'Allow MIDI for this page in the browser’s site settings, then search again. If that does not help, try Chrome or Edge.',
    }
  }
  if (status === 'connecting') {
    return {
      tone: 'waiting',
      title: 'Waiting for MIDI access',
      help: 'If the browser asks for permission, allow it.',
    }
  }
  if (lastKey) {
    return {
      tone: 'ok',
      title: `It works: ${noteName(lastKey.note)}, strength ${lastKey.velocity} of 127`,
      help: `${keyCount} key ${keyCount === 1 ? 'press' : 'presses'} received`,
    }
  }
  if (inputs.length === 0) {
    return {
      tone: 'problem',
      title: 'No MIDI keyboard found',
      help: 'Check the cable and that the keyboard is switched on.',
    }
  }
  if (!inputs.some((input) => enabledIds.has(input.id))) {
    return inputs.some((input) => input.failed)
      ? {
          tone: 'problem',
          title: 'The keyboard could not be opened',
          help: 'Another program or browser may be using it. Close that, then search again.',
        }
      : {
          tone: 'problem',
          title: 'The keyboard is switched off in the app',
          help: 'Switch it on under “Inputs” in the MIDI settings (top bar).',
        }
  }
  if (otherSignal) {
    return {
      tone: 'waiting',
      title: 'Connected, but no piano key yet',
      help: 'A button, slider or pedal was received. Now press a piano key.',
    }
  }
  return {
    tone: 'waiting',
    title: 'Press a key on your keyboard',
    help: 'If nothing happens here, another program or browser may be using the keyboard.',
  }
}
