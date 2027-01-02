import Modal from '@/components/Modal'
import Toast from '@/components/Toast'
import { useSong } from '@/features/data'
import { useSongMetadata } from '@/features/data/library'
import { getExercise } from '@/features/exercises'
import { useExerciseTexts } from '@/features/exercises/texts'
import {
  Finger,
  getActivePracticeFingers,
  getFingerKey,
  getFingerMap,
  getPracticeNotes,
  HandFinger,
} from '@/features/fingering'
import { saveHistoryRun } from '@/features/history'
import { usePracticeTime } from '@/features/history/usePracticeTime'
import { useTexts } from '@/features/i18n'
import midiState from '@/features/midi'
import { getSettingsId, usePersistedState } from '@/features/persist'
import { requiresPermissionAtom, scanFolders } from '@/features/persist/persistence'
import { usePlayer, type Attempt } from '@/features/player'
import { saveRun, type Advice } from '@/features/progress'
import {
  countRun,
  getCurrentPart,
  getPartPath,
  goToNextPart,
  isPartDone,
  loadSession,
  savePracticeDay,
  saveSession,
  type Session,
} from '@/features/session'
import { loadSecondsLeft, useSessionClock } from '@/features/session/clock'
import { applyStep, planStep, type HandsFreeStep } from '@/features/session/hands-free'
import { HandsFreeBreak } from '@/features/session/HandsFreeBreak'
import { useHandsFree } from '@/features/session/useHandsFree'
import {
  getNextStep,
  getPracticeStep,
  getStepRange,
  isStepDone,
  loadSongsProgress,
  savePass,
  type PracticeStep,
  type SongProgress,
} from '@/features/song-progress'
import {
  getDefaultSongSettings,
  getHandSettings,
  getSongSettings,
  SongVisualizer,
  useShowStaff,
} from '@/features/SongVisualization'
import { getAccuracy, summarize } from '@/features/summary'
import { getSynthStub } from '@/features/synth'
import {
  useEventListener,
  useLazyStableRef,
  useOnUnmount,
  usePlayerState,
  useSongSettings,
  useWakeLock,
} from '@/hooks'
import { MidiStateEvent, Song, SongConfig, SongNote, SongSource, VisualizationMode } from '@/types'
import { getHands, round } from '@/utils'
import * as RadixToast from '@radix-ui/react-toast'
import clsx from 'clsx'
import { useAtomValue } from 'jotai'
import { AlertCircle, ArrowLeft, RefreshCw } from 'lucide-react'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { SettingsPanel, TopBar } from './components'
import CountdownOverlay from './components/CountdownOverlay'
import { MidiModal } from './components/MidiModal'
import { PracticeHint } from './components/PracticeHint'
import { StatsPopup } from './components/StatsPopup'
import { SummaryModal } from './components/SummaryModal'
import { TempoNotice } from './components/TempoNotice'
import TimelineStrip from './components/TimelineStrip'
import TransportBar from './components/TransportBar'

const MIN_PRACTICE_SPEED = 0.4
const SPEED_STEP = 0.2

function RequiresPermissionPrompt({
  onGrantPermission,
  onGoBack,
}: {
  onGrantPermission: () => void
  onGoBack: () => void
}) {
  const texts = useTexts().play
  return (
    <div className="flex h-dvh items-center justify-center bg-gray-50">
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 shadow-lg">
        <div className="mb-4 flex items-center gap-3">
          <AlertCircle className="h-6 w-6 text-orange-500" />
          <h2 className="text-lg font-medium text-gray-900">{texts.permissionTitle}</h2>
        </div>
        <p className="mb-6 text-sm text-gray-600">{texts.permissionText}</p>
        <div className="flex gap-3">
          <button
            onClick={onGoBack}
            className="flex items-center gap-2 rounded-md border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50"
          >
            <ArrowLeft className="h-4 w-4" />
            {texts.goBack}
          </button>
          <button
            onClick={onGrantPermission}
            className="flex items-center gap-2 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
          >
            <RefreshCw className="h-4 w-4" />
            {texts.grant}
          </button>
        </div>
      </div>
    </div>
  )
}

function SongNotFound({ songTitle, onGoBack }: { songTitle?: string; onGoBack: () => void }) {
  const texts = useTexts().play
  return (
    <div className="flex h-dvh items-center justify-center bg-gray-50">
      <div className="mx-auto max-w-md rounded-lg bg-white p-6 text-center shadow-lg">
        <div className="mb-4">
          <AlertCircle className="mx-auto h-12 w-12 text-red-500" />
        </div>
        <h2 className="mb-2 text-lg font-medium text-gray-900">{texts.notFound}</h2>
        {songTitle && <p className="mb-4 text-sm text-gray-600">{texts.couldNotLoad(songTitle)}</p>}
        <p className="mb-6 text-sm text-gray-500">{texts.notFoundText}</p>
        <button
          onClick={onGoBack}
          className="mx-auto flex cursor-pointer items-center gap-2 rounded-md bg-black px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-gray-800"
        >
          <ArrowLeft className="h-4 w-4" />
          {texts.backToSongs}
        </button>
      </div>
    </div>
  )
}

export default function PlaySongPage() {
  const [searchParams] = useSearchParams()
  // Start afresh when going from one song to another.
  return <PlaySong key={searchParams.toString()} />
}

function PlaySong() {
  const [searchParams, _setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  let {
    source,
    id,
    recording,
    random,
  }: { source: SongSource; id: string; recording?: string; random?: string } = Object.fromEntries(
    searchParams,
  ) as any

  // If source or id is messed up, redirect to the homepage
  if (!source || !id) {
    navigate('/', { replace: true })
    return null
  }
  id = decodeURIComponent(id)

  const player = usePlayer()
  const [showStaff] = useShowStaff()
  const [isMidiModalOpen, setMidiModal] = useState(false)
  const [statsVisible, setStatsVisible] = useState(false)
  const [isSettingsOpen, setSettingsOpen] = useState(false)
  const playerState = usePlayerState()
  const countdownTotal = useAtomValue(player.countdownTotal)
  const countdownRemaining = useAtomValue(player.countdownRemaining)
  const synth = useLazyStableRef(() => getSynthStub('acoustic_grand_piano'))
  const exercise = source === 'builtin' ? getExercise(id) : undefined
  const texts = useTexts()
  const getText = useExerciseTexts()
  const randomSeed = exercise && random ? Number(random) : undefined
  let { data: song, error, isLoading, mutate } = useSong(id, source, randomSeed)
  let songMeta = useSongMetadata(id, source)
  // Separate settings, because the loop range depends on the length.
  const settingsId = randomSeed === undefined ? getSettingsId(id, source) : `${id}/random`
  const range = useAtomValue(player.getRange())
  const selectedRange = useMemo(
    () => (range ? { start: range[0], end: range[1] } : undefined),
    [range],
  )
  const requiresPermission = useAtomValue(requiresPermissionAtom)
  const [toastMsg, setToastMsg] = useState<string | null>('')
  const [toastKey, setToastKey] = useState<string>('')
  const toastKeyRef = useRef(toastKey)

  const [hasRandomPart] = usePersistedState('exercises/random-part', false)
  const [songConfig, setSongConfig] = useSongSettings(settingsId)
  const isRecording = !!recording
  const isLooping = songConfig.loop?.enabled ?? false
  // While waiting for the right keys, the tempo says nothing.
  const isAutoTempo = isLooping && !!songConfig.autoTempo && !songConfig.waiting
  useWakeLock()
  const hand =
    songConfig.left && songConfig.right
      ? 'both'
      : songConfig.left
        ? 'left'
        : songConfig.right
          ? 'right'
          : 'none'

  // Hack for updating player when config changes.
  // Maybe move to the onChange? Or is this chill.
  const { waiting, left, right } = songConfig
  useEffect(() => {
    player.setWait(waiting)
    if (left && right) {
      player.setHand('both')
    } else {
      player.setHand(left ? 'left' : 'right')
    }
  }, [waiting, left, right, player])

  // Practice certain fingers: the user plays their notes and the app plays all others.
  const practiceKey = getActivePracticeFingers(songConfig.practiceFingers, hand).join()
  const { fingerOverrides, tracks } = songConfig
  const practiceNotes = useMemo(() => {
    if (!song || !practiceKey) return null
    const hands = getHandSettings({ tracks } as SongConfig)
    const fingers = getFingerMap(song, hands, songConfig.transpose ?? 0, fingerOverrides)
    return getPracticeNotes(fingers, practiceKey.split(',') as HandFinger[])
  }, [song, practiceKey, tracks, songConfig.transpose, fingerOverrides])
  useEffect(() => {
    player.setPracticeNotes(practiceNotes)
    return () => player.setPracticeNotes(null)
  }, [practiceNotes, player])

  const finishedAttempt = useAtomValue(player.finishedAttempt)
  const finishedPass = useAtomValue(player.finishedPass)
  const fingers = useMemo(() => {
    if (!song || (!finishedAttempt && !finishedPass)) return null
    const hands = getHandSettings({ tracks } as SongConfig)
    return getFingerMap(song, hands, songConfig.transpose ?? 0, fingerOverrides)
  }, [song, finishedAttempt, finishedPass, tracks, songConfig.transpose, fingerOverrides])
  const summary = useMemo(
    () => (finishedAttempt && fingers ? summarize(finishedAttempt, fingers) : null),
    [finishedAttempt, fingers],
  )
  const speed = useAtomValue(player.getBpmModifier())

  // Progress only counts if all notes of both hands were played.
  const savedAttempt = useRef<Attempt | null>(null)
  const [advice, setAdvice] = useState<Advice>()
  useEffect(() => {
    if (!exercise || !song || !summary || !finishedAttempt) return
    // Once per attempt, even if the settings change while the summary is open.
    if (savedAttempt.current === finishedAttempt) return
    savedAttempt.current = finishedAttempt
    const isComplete = song.notes.every((note) => finishedAttempt.played.has(note))
    const run = { accuracy: getAccuracy(summary), speed, waiting }
    setAdvice(isComplete ? saveRun(exercise.id, run) : undefined)
  }, [exercise, song, summary, finishedAttempt, speed, waiting])

  // Remembers which measures of a song are hard. Exercises have their own progress.
  const hasSongProgress = !exercise && !isRecording && (source === 'builtin' || source === 'local')
  const [songProgress, setSongProgress] = useState<SongProgress | undefined>(
    () => loadSongsProgress()[settingsId],
  )
  const recordedPasses = useRef(new WeakSet<object>())
  useEffect(() => {
    // A complete run, or a pass through the loop which has its own tempo.
    const pass = finishedAttempt ? { ...finishedAttempt, speed } : finishedPass
    const key = finishedAttempt ?? finishedPass
    if (!hasSongProgress || !pass || !key || recordedPasses.current.has(key)) return
    recordedPasses.current.add(key)
    // When practicing fingers, the app plays most of the notes.
    if (practiceNotes || hand === 'none') return
    const tracksOfHands = getHands({ tracks } as SongConfig)
    setSongProgress(savePass(settingsId, { ...pass, hand, waiting }, tracksOfHands))
  }, [
    hasSongProgress,
    finishedAttempt,
    finishedPass,
    practiceNotes,
    settingsId,
    tracks,
    hand,
    speed,
    waiting,
  ])

  // The history of practicing has everything, also what the progress ignores.
  const hasHistory = !!exercise || hasSongProgress
  const historyRuns = useRef(new WeakSet<object>())
  useEffect(() => {
    const key = finishedAttempt ?? finishedPass
    if (!hasHistory || !song || !fingers || !key || historyRuns.current.has(key)) return
    historyRuns.current.add(key)
    const played = new Set(key.played)
    const { left, right } = getHands({ tracks } as SongConfig)
    saveHistoryRun(exercise?.id ?? settingsId, key, fingers, {
      isComplete: song.notes.every(
        (note) => played.has(note) || (note.track !== left && note.track !== right),
      ),
      speed: finishedAttempt ? speed : (finishedPass?.speed ?? speed),
      waiting,
    })
  }, [
    hasHistory,
    song,
    fingers,
    finishedAttempt,
    finishedPass,
    tracks,
    exercise,
    settingsId,
    speed,
    waiting,
  ])
  usePracticeTime(playerState.playing && !isRecording)

  const [startedStep, setStartedStep] = useState<PracticeStep>()
  const [isHintClosed, setHintClosed] = useState(false)
  const loopRange = songConfig.loop?.range
  const { currentStep, isCurrentStepDone, nextStep } = useMemo(() => {
    if (!song || !hasSongProgress || !songProgress) return {}
    const tracksOfHands = getHands({ tracks } as SongConfig)
    // Until the user changes the loop or the hand
    const range = startedStep && getStepRange(startedStep, song)
    const isCurrent =
      isLooping &&
      startedStep?.hand === hand &&
      range?.start === loopRange?.start &&
      range?.end === loopRange?.end
    const currentStep = isCurrent ? startedStep : undefined
    return {
      currentStep,
      isCurrentStepDone: !!currentStep && isStepDone(songProgress, currentStep),
      nextStep: currentStep
        ? getNextStep(songProgress, currentStep, song, tracksOfHands)
        : getPracticeStep(songProgress, song, tracksOfHands),
    }
  }, [song, hasSongProgress, songProgress, tracks, startedStep, isLooping, hand, loopRange])
  const isStopped = !playerState.playing && !playerState.countingDown
  const isHintVisible =
    !isHintClosed &&
    !summary &&
    (currentStep ? isCurrentStepDone : isStopped && !isLooping && !!nextStep)

  // The daily session, if this is its current part.
  const [session, setSession] = useState(loadSession)
  const currentPart = session && getCurrentPart(session)
  const part =
    currentPart?.id === id && currentPart.source === source && !recording ? currentPart : undefined
  const changeSession = (session: Session) => {
    saveSession(session)
    setSession(session)
  }
  const countedAttempt = useRef<Attempt | null>(null)
  useEffect(() => {
    if (!finishedAttempt || countedAttempt.current === finishedAttempt) return
    countedAttempt.current = finishedAttempt
    savePracticeDay()
    if (session && part) changeSession(countRun(session))
  }, [finishedAttempt, session, part])
  // The speed stays the same from song to song, but a new part starts at full speed.
  const isNewPart = part?.runsDone === 0
  useEffect(() => {
    if (isNewPart) player.setBpmModifier(1)
  }, [isNewPart, player])

  const openSession = (newSession: Session) => {
    const next = getCurrentPart(newSession)
    saveSession(newSession)
    player.stop()
    const seed = hasRandomPart ? Date.now() % 1_000_000 : undefined
    navigate(next ? getPartPath(next, seed) : '/exercises')
  }
  const handleNextPart = () => session && openSession(goToNextPart(session, Date.now()))

  const metronome = songConfig.metronome ?? getDefaultSongSettings(song ?? undefined).metronome
  const loopConfig = songConfig.loop ?? getDefaultSongSettings(song ?? undefined).loop
  const countdownEnabled =
    songConfig.countdownEnabled ?? getDefaultSongSettings(song ?? undefined).countdownEnabled
  const transpose = songConfig.transpose ?? getDefaultSongSettings(song ?? undefined).transpose
  useEffect(() => {
    if (!songConfig.metronome) {
      setSongConfig({ ...songConfig, metronome })
    }
  }, [metronome, setSongConfig, songConfig])
  useEffect(() => {
    if (!songConfig.loop) {
      setSongConfig({ ...songConfig, loop: loopConfig })
    }
  }, [loopConfig, setSongConfig, songConfig])
  useEffect(() => {
    if (songConfig.countdownEnabled == null) {
      setSongConfig({ ...songConfig, countdownEnabled })
    }
  }, [countdownEnabled, setSongConfig, songConfig])
  useEffect(() => {
    if (songConfig.transpose == null) {
      setSongConfig({ ...songConfig, transpose })
    }
  }, [transpose, setSongConfig, songConfig])
  useEffect(() => {
    player.applyMetronomeConfig(metronome)
  }, [metronome, player])
  useEffect(() => {
    player.applyCountdownConfig(countdownEnabled)
  }, [countdownEnabled, player])
  useEffect(() => {
    player.applyTransposeConfig(transpose)
  }, [transpose, player])
  useEffect(() => {
    player.setAutoTempo(isAutoTempo)
    return () => player.setAutoTempo(false)
  }, [isAutoTempo, player])
  useEffect(() => {
    if (loopConfig.enabled) {
      player.setRange(loopConfig.range)
    } else {
      player.setRange(undefined)
    }
  }, [loopConfig, player])

  // Starts only after the effects above have applied the new settings to the player.
  const [startRequest, setStartRequest] = useState(0)
  useEffect(() => {
    if (startRequest === 0) return
    if (isHandsFreeRef.current) player.applyCountdownConfig(true)
    player.restart()
    player.play()
  }, [startRequest, player])

  // Hands-free: after one click, the whole session runs by itself.
  const handsFree = useHandsFree()
  const isHandsFree = !!part && handsFree.isOn
  const isHandsFreeRef = useRef(isHandsFree)
  useEffect(() => {
    isHandsFreeRef.current = isHandsFree
  })
  const secondsLeft = useSessionClock(part && session, playerState.playing)
  const startHandsFree = (song: Song) => {
    // In a loop, a run would never end.
    const config = getSongSettings(settingsId, song)
    setSongConfig({ ...config, loop: { ...config.loop, enabled: false } })
    setStartRequest((count) => count + 1)
  }
  const hasAutoStarted = useRef(false)
  useEffect(() => {
    if (!song || !isHandsFree || !handsFree.isStarted) return
    const startIfReady = () => {
      // Until the sounds are loaded, the player still has the song before.
      const isReady = player.getSong() === song && player.store.get(player.state) === 'Paused'
      if (hasAutoStarted.current || !isReady) return
      hasAutoStarted.current = true
      startHandsFree(song)
    }
    startIfReady()
    return player.store.sub(player.state, startIfReady)
  }, [song, isHandsFree, handsFree.isStarted, player])

  // A run without any key has no summary and doesn't count. The user may be gone, so stop there.
  const [isNothingPlayed, setNothingPlayed] = useState(false)
  const wasPlaying = useRef(false)
  const { setStarted } = handsFree
  useEffect(() => {
    if (playerState.playing) {
      wasPlaying.current = true
      // Starting it in the usual way is as good as the button for hands-free.
      hasAutoStarted.current = true
      setStarted(true)
      setNothingPlayed(false)
    } else if (wasPlaying.current) {
      wasPlaying.current = false
      const isAtEnd = player.currentSongTime > 0 && player.currentSongTime >= player.getDuration()
      setNothingPlayed(isAtEnd && !player.store.get(player.finishedAttempt))
    }
  }, [playerState.playing, player, setStarted])

  useOnUnmount(() => player.stop())

  useEffect(() => {
    if (!song) return
    // TODO: handle invalid song. Pipe up not-found midi for 400s etc.
    const config = getSongSettings(settingsId, song)
    setSongConfig(config)
    player.setSong(song, config)
  }, [song, setSongConfig, settingsId, player])

  /** For changes by the user. The time decides which settings win when loading a backup. */
  const changeSongConfig = (config: SongConfig) =>
    setSongConfig({ ...config, changedAt: Date.now() })

  function showToast(msg: string) {
    const newKey = Date.now().toString()
    setToastMsg(msg)
    setToastKey(newKey)
    toastKeyRef.current = newKey
  }

  function hideToast(open: boolean) {
    if (open) return
    setToastMsg((msg) => {
      /*
       * This check prevents a race condition where an old toast's
       * timer clears a new toast's message.
       * This is done by comparing toastKey (from closure) with
       * toastKeyRef.current ie the latest key
       */
      if (toastKeyRef.current === toastKey) {
        return ''
      }
      return msg
    })
  }

  const handleMetronomeToggle = () => {
    const enabled = !metronome.enabled
    const nextVolume = metronome.volume ?? 0.6
    changeSongConfig({
      ...songConfig,
      metronome: {
        ...metronome,
        enabled,
        volume: enabled ? nextVolume : metronome.volume,
      },
    })
  }

  useEventListener<KeyboardEvent>('keydown', (evt: KeyboardEvent) => {
    // Keys belong to the dialog while it's open.
    if (summary && !isRecording) return
    if (evt.code === 'Space') {
      evt.preventDefault()
      player.toggle()
    } else if (evt.shiftKey && evt.code === 'Comma') {
      player.seekToPreviousMeasure()
    } else if (evt.shiftKey && evt.code === 'Period') {
      player.seekToNextMeasure()
    } else if (evt.code === 'Comma') {
      player.seek(player.currentSongTime - 16 / 1000)
    } else if (evt.code === 'Period') {
      player.seek(player.currentSongTime + 16 / 1000)
    } else if (evt.code === 'Slash' && !evt.shiftKey) {
      setStatsVisible(!statsVisible)
    } else if (evt.code === 'Semicolon') {
      changeSongConfig({ ...songConfig, waiting: !waiting })
    } else if (evt.code === 'KeyP') {
      if (isLooping) {
        handleLoopingToggle(false)
      } else {
        handleLoopingToggle(true)
      }
    } else if (evt.code === 'KeyO') {
      if (isLooping && range) {
        player.seek(range[0])
      }
    } else if (evt.ctrlKey && evt.code === 'ArrowLeft') {
      if (!range) return
      const newTime = player.getPreviousMeasureTime(range[1])
      if (newTime === undefined) return
      showToast(texts.play.loopEnd(player.getMeasureForTime(newTime).number))
      player.setRange({
        start: range[0],
        end: newTime,
      })
    } else if (evt.ctrlKey && evt.code === 'ArrowRight') {
      if (!range) return
      const newTime = player.getNextMeasureTime(range[1])
      if (newTime === undefined) return
      showToast(texts.play.loopEnd(player.getMeasureForTime(newTime).number))
      player.setRange({
        start: range[0],
        end: newTime,
      })
    } else if (evt.code === 'ArrowLeft') {
      if (!range) return
      const newTime = player.getPreviousMeasureTime(range[0])
      if (newTime === undefined) return
      showToast(texts.play.loopStart(player.getMeasureForTime(newTime).number))
      player.setRange({
        start: newTime,
        end: range[1],
      })
    } else if (evt.code === 'ArrowRight') {
      if (!range) return
      const newTime = player.getNextMeasureTime(range[0])
      if (newTime === undefined) return
      showToast(texts.play.loopStart(player.getMeasureForTime(newTime).number))
      player.setRange({
        start: newTime,
        end: range[1],
      })
    } else if (evt.code === 'Equal') {
      player.increaseBpm()
    } else if (evt.code === 'Minus') {
      player.decreaseBpm()
    } else if (evt.code === 'BracketLeft') {
      changeSongConfig({ ...songConfig, left: !songConfig.left })
    } else if (evt.code === 'BracketRight') {
      changeSongConfig({ ...songConfig, right: !songConfig.right })
    } else if (evt.shiftKey && evt.code === 'Quote') {
      const modes: VisualizationMode[] = ['falling-notes', 'sheet', 'score']
      const next = (modes.indexOf(songConfig.visualization) + 1) % modes.length
      changeSongConfig({ ...songConfig, visualization: modes[next] })
    } else if (evt.code === 'Digit0') {
      player.seek(0)
    }
  })

  useEffect(() => {
    const handleMidiEvent = ({ type, note, velocity }: MidiStateEvent) => {
      if (type === 'down') {
        synth.playNote(note, velocity)
      } else {
        synth.stopNote(note, velocity)
      }
    }

    midiState.subscribe(handleMidiEvent)
    return function cleanup() {
      midiState.unsubscribe(handleMidiEvent)
    }
  }, [synth, song, songConfig])

  const handleLoopingToggle = (enable: boolean) => {
    const duration = player.getDuration()
    const fallbackRange = { start: 0, end: duration }
    const range = loopConfig.range ?? fallbackRange
    changeSongConfig({
      ...songConfig,
      loop: {
        enabled: enable,
        range,
      },
    })
  }

  const handleRepeat = (newSpeed = speed) => {
    player.setBpmModifier(newSpeed)
    player.restart()
    player.play()
  }

  const handleRepeatWithoutWaiting = () => {
    player.setWait(false)
    changeSongConfig({ ...songConfig, waiting: false })
    handleRepeat()
  }

  const handlePracticePassage = (from: number, to: number) => {
    const first = song?.measures[from - 1]
    const last = song?.measures[to - 1]
    if (!first || !last) return
    const range = { start: first.time, end: last.time + last.duration }
    player.restart()
    player.setRange(range)
    changeSongConfig({ ...songConfig, loop: { enabled: true, range } })
    player.play()
  }

  const handlePracticeStep = (step: PracticeStep) => {
    const range = song && getStepRange(step, song)
    if (!range) return
    player.pause()
    player.setBpmModifier(step.speed)
    changeSongConfig({
      ...songConfig,
      left: step.hand !== 'right',
      right: step.hand !== 'left',
      waiting: false,
      autoTempo: true,
      practiceFingers: [],
      loop: { enabled: true, range },
    })
    setStartedStep(step)
    setHintClosed(false)
    setStartRequest((count) => count + 1)
  }

  const handlePlaySong = () => {
    player.pause()
    player.setBpmModifier(startedStep?.targetSpeed ?? 1)
    changeSongConfig({
      ...songConfig,
      left: true,
      right: true,
      loop: { ...loopConfig, enabled: false },
    })
    setStartedStep(undefined)
    setStartRequest((count) => count + 1)
  }

  const handleHandsFreeStep = (step: HandsFreeStep) => {
    setNothingPlayed(false)
    switch (step) {
      case 'repeat':
        return handleRepeat()
      case 'faster':
        return handleRepeat(Math.min(1, speed + SPEED_STEP))
      case 'slower':
        return handleRepeat(Math.max(MIN_PRACTICE_SPEED, speed - SPEED_STEP))
      case 'without-waiting':
        return handleRepeatWithoutWaiting()
      default:
        if (session) openSession(applyStep(session, step, Date.now()))
    }
  }

  const handleFingerChange = (note: SongNote, finger: Finger | undefined) => {
    const fingerOverrides = { ...songConfig.fingerOverrides }
    if (finger) {
      fingerOverrides[getFingerKey(note)] = finger
    } else {
      delete fingerOverrides[getFingerKey(note)]
    }
    changeSongConfig({ ...songConfig, fingerOverrides })
  }

  const handleWaitingToggle = () => {
    changeSongConfig({ ...songConfig, waiting: !waiting })
  }

  const handleAutoTempoToggle = () => {
    const autoTempo = !isAutoTempo
    changeSongConfig({ ...songConfig, autoTempo, waiting: autoTempo ? false : waiting })
  }

  // Handle permission required for local files
  if (source === 'local' && requiresPermission) {
    return (
      <RequiresPermissionPrompt
        onGrantPermission={async () => {
          await scanFolders()
          mutate()
        }}
        onGoBack={() => {
          player.stop()
          navigate('/songs')
        }}
      />
    )
  }

  // Handle song not found
  if (error || (source === 'local' && !song && !isLoading)) {
    return (
      <SongNotFound
        songTitle={songMeta?.title}
        onGoBack={() => {
          player.stop()
          navigate('/songs')
        }}
      />
    )
  }

  return (
    <>
      <title>{texts.play.pageTitle}</title>
      <div
        // Not h-screen: on tablets that includes the area behind the browser's toolbar.
        className="fixed inset-0 grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr_auto] outline-none"
        {...midiState.getListenerProps()}
        autoFocus
      >
        {!isRecording && (
          <TopBar
            title={exercise ? getText(exercise).title : songMeta?.title}
            onClickBack={() => {
              player.stop()
              navigate(exercise || part ? '/exercises' : '/')
            }}
            onClickMidi={(e) => {
              e.stopPropagation()
              setMidiModal(!isMidiModalOpen)
            }}
            isSettingsOpen={isSettingsOpen}
            onToggleSettings={() => setSettingsOpen((prev) => !prev)}
            onClickStats={() => setStatsVisible(!statsVisible)}
            statsVisible={statsVisible}
          />
        )}
        <div
          className={clsx(
            'relative h-full min-h-0 min-w-0',
            songConfig.visualization === 'falling-notes' ? 'bg-[#0f1014]' : 'bg-white',
          )}
        >
          <SongVisualizer
            song={song}
            config={songConfig}
            hand={hand}
            handSettings={getHandSettings(songConfig)}
            selectedRange={selectedRange}
            getTime={() => player.getTime()}
            enableTouchscroll={songConfig.visualization === 'falling-notes'}
            showFingerLegend={!isRecording}
            showStaff={showStaff && !isRecording}
            onFingerChange={handleFingerChange}
            practiceNotes={practiceNotes}
          />
          {playerState.countingDown && countdownTotal > 0 && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <CountdownOverlay total={countdownTotal} remaining={countdownRemaining} />
            </div>
          )}
          {!isRecording && <TempoNotice />}
          {isHandsFree && playerState.playing && (
            <p className="pointer-events-none absolute right-3 bottom-3 z-10 rounded-full bg-violet-700 px-3 py-1 text-sm font-medium text-white">
              {secondsLeft > 0
                ? texts.handsFree.timeLeft(Math.ceil(secondsLeft / 60))
                : texts.handsFree.timeUp}
            </p>
          )}
          {/* After reloading the page, the browser wants a click before it plays any sound. */}
          {song && isHandsFree && !handsFree.isStarted && (
            <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
              <button
                type="button"
                className="pointer-events-auto cursor-pointer rounded-xl bg-violet-600 px-8 py-5 text-2xl font-semibold text-white shadow-lg hover:bg-violet-700"
                onClick={() => setStarted(true)}
              >
                {texts.handsFree.start}
              </button>
            </div>
          )}
          {isHintVisible && (
            <PracticeHint
              done={currentStep}
              next={nextStep}
              onPractice={handlePracticeStep}
              onPlaySong={handlePlaySong}
              onClose={() => setHintClosed(true)}
            />
          )}
          {!isRecording && isSettingsOpen ? (
            <div className="absolute top-0 right-0 h-full w-[360px] border-l border-[#2b2a33] bg-[#121016] shadow-2xl">
              <SettingsPanel
                onChange={changeSongConfig}
                config={songConfig}
                song={song}
                onLoopToggled={handleLoopingToggle}
                isLooping={isLooping}
                onClose={() => setSettingsOpen(false)}
              />
            </div>
          ) : null}
        </div>
        {!isRecording && (
          <div className="bg-[#141419]">
            <TimelineStrip
              song={song}
              rangeSelection={selectedRange}
              setRange={(range) => {
                if (!range) {
                  changeSongConfig({ ...songConfig, loop: { ...loopConfig, enabled: false } })
                  return
                }
                changeSongConfig({
                  ...songConfig,
                  loop: { enabled: true, range },
                })
              }}
              isLooping={isLooping}
            />
            <TransportBar
              isPlaying={playerState.playing}
              isLoading={!playerState.canPlay}
              onTogglePlaying={() => player.toggle()}
              onClickRestart={() => player.restart()}
              isLooping={isLooping}
              onToggleLoop={() => handleLoopingToggle(!isLooping)}
              isAutoTempo={isAutoTempo}
              onToggleAutoTempo={handleAutoTempoToggle}
              isWaiting={waiting}
              onToggleWaiting={handleWaitingToggle}
              hands={left && right ? 'both' : left ? 'left' : 'right'}
              onChangeHands={(hands) =>
                changeSongConfig({
                  ...songConfig,
                  left: hands !== 'right',
                  right: hands !== 'left',
                })
              }
              isMetronomeOn={metronome.enabled}
              onToggleMetronome={handleMetronomeToggle}
            />
          </div>
        )}
      </div>
      {!isRecording && (
        <>
          <MidiModal isOpen={isMidiModalOpen} onClose={() => setMidiModal(false)} />
          {statsVisible && <StatsPopup />}
          {summary && (
            <SummaryModal
              summary={summary}
              exerciseId={exercise?.id}
              advice={advice}
              session={
                session &&
                part && {
                  part: session.index + 1,
                  parts: session.parts.length,
                  run: part.runsDone,
                  runs: part.runs,
                  isDone: isPartDone(part, { advice }),
                  onNext: handleNextPart,
                }
              }
              handsFreeBreak={
                session &&
                isHandsFree && (
                  <HandsFreeBreak
                    session={session}
                    step={planStep({
                      session,
                      advice,
                      accuracy: getAccuracy(summary),
                      speed,
                      waiting,
                      canSlowDown: speed > MIN_PRACTICE_SPEED,
                      isTimeUp: loadSecondsLeft(session) === 0,
                    })}
                    onStep={handleHandsFreeStep}
                  />
                )
              }
              canSlowDown={speed > MIN_PRACTICE_SPEED}
              onClose={() => player.resetAttempt_()}
              onRepeat={() => handleRepeat()}
              onRepeatSlower={() => handleRepeat(Math.max(MIN_PRACTICE_SPEED, speed - SPEED_STEP))}
              onRepeatFaster={() => handleRepeat(Math.min(1, speed + SPEED_STEP))}
              onRepeatWithoutWaiting={handleRepeatWithoutWaiting}
              onPracticePassage={handlePracticePassage}
              practiceStep={nextStep}
              onPracticeStep={handlePracticeStep}
            />
          )}
          {session && isHandsFree && isNothingPlayed && !summary && (
            <Modal show onClose={() => setNothingPlayed(false)} modalClassName="max-w-2xl">
              <div className="p-6 pt-14">
                <HandsFreeBreak
                  session={session}
                  step="repeat"
                  isNothingPlayed
                  onStep={handleHandsFreeStep}
                />
              </div>
            </Modal>
          )}
          <Toast
            open={!!toastMsg}
            onOpenChange={hideToast}
            title={toastMsg ? toastMsg : ''}
            toastKey={toastKey}
          />
          <RadixToast.Viewport
            label={texts.common.notifications}
            className="fixed right-4 bottom-4 z-50 flex w-80 max-w-[100vw] flex-col-reverse gap-3 p-4"
          />
        </>
      )}
    </>
  )
}
