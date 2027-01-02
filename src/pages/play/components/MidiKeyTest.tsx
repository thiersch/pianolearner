import { useLanguage, useTexts } from '@/features/i18n'
import {
  connectMidi,
  enabledInputIdsAtom,
  midiInputsAtom,
  midiMonitorAtom,
  midiStatusAtom,
  sustainPedalAtom,
} from '@/features/midi'
import { getNoteNameWithOctave } from '@/features/theory'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'

type Result = { tone: 'ok' | 'waiting' | 'problem'; title: string; help?: string }

const TONE_CLASSES: Record<Result['tone'], string> = {
  ok: 'bg-emerald-400',
  waiting: 'bg-amber-400',
  problem: 'bg-red-400',
}

/** Shows whether key presses of a connected MIDI keyboard reach the app, and if not, why. */
export function MidiKeyTest() {
  const texts = useTexts().keyTest
  const language = useLanguage()
  const result = useTestResult()
  const inputs = useAtomValue(midiInputsAtom)
  const { heldNotes } = useAtomValue(midiMonitorAtom)
  const isPedalDown = useAtomValue(sustainPedalAtom)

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
              {getNoteNameWithOctave(note, language)}
            </span>
          ))}
        {isPedalDown && (
          <span className="rounded bg-emerald-700 px-2 py-1 text-xs font-bold">{texts.pedal}</span>
        )}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-xs text-gray-500">
          {inputs.map((input) => input.name).join(', ') || texts.noDevice}
        </span>
        <button
          type="button"
          className="shrink-0 rounded-md border border-[#3a3444] px-2 py-1 text-xs text-gray-300 hover:text-white"
          onClick={connectMidi}
        >
          {texts.searchAgain}
        </button>
      </div>
    </div>
  )
}

function useTestResult(): Result {
  const texts = useTexts().keyTest
  const language = useLanguage()
  const status = useAtomValue(midiStatusAtom)
  const inputs = useAtomValue(midiInputsAtom)
  const enabledIds = useAtomValue(enabledInputIdsAtom)
  const { lastKey, keyCount, otherSignal } = useAtomValue(midiMonitorAtom)

  if (status === 'unsupported') {
    return {
      tone: 'problem',
      title: texts.unsupported,
      help: texts.unsupportedHelp,
    }
  }
  if (status === 'blocked') {
    return {
      tone: 'problem',
      title: texts.blocked,
      help: texts.blockedHelp,
    }
  }
  if (status === 'connecting') {
    return {
      tone: 'waiting',
      title: texts.connecting,
      help: texts.connectingHelp,
    }
  }
  if (lastKey) {
    return {
      tone: 'ok',
      title: texts.works(getNoteNameWithOctave(lastKey.note, language), lastKey.velocity),
      help: texts.received(keyCount),
    }
  }
  if (inputs.length === 0) {
    return {
      tone: 'problem',
      title: texts.notFound,
      help: texts.notFoundHelp,
    }
  }
  if (!inputs.some((input) => enabledIds.has(input.id))) {
    return inputs.some((input) => input.failed)
      ? {
          tone: 'problem',
          title: texts.failed,
          help: texts.failedHelp,
        }
      : {
          tone: 'problem',
          title: texts.off,
          help: texts.offHelp,
        }
  }
  if (otherSignal) {
    return {
      tone: 'waiting',
      title: texts.noKeyYet,
      help: texts.noKeyYetHelp,
    }
  }
  return {
    tone: 'waiting',
    title: texts.press,
    help: texts.pressHelp,
  }
}
