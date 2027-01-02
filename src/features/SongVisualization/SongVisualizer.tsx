import { Canvas } from '@/components'
import {
  Finger,
  FingerLegend,
  getActivePracticeFingers,
  getFingerMap,
  getHandShifts,
  useFingerNumbers,
} from '@/features/fingering'
import { useLanguage } from '@/features/i18n'
import { ScoreView } from '@/features/score'
import * as touchscroll from '@/features/SongVisualization/touchscroll'
import { transposeKeySignature } from '@/features/theory'
import { useSize } from '@/hooks'
import { Hand, Song, SongConfig, SongNote } from '@/types'
import { LegacyRef, useEffect, useMemo, useRef } from 'react'
import { usePlayer } from '../player'
import { GivenState, render } from './canvas-renderer'
import { waitForImages } from './images'
import { getStaffContent } from './staff-layout'
import { PIXELS_PER_SECOND as pps } from './utils'

type HandSettings = {
  [trackId: string]: {
    hand: Hand | 'none'
  }
}

type CanvasRendererProps = {
  song: Song | undefined
  config: SongConfig
  hand: Hand
  handSettings: HandSettings
  getTime: () => number
  constrictView?: boolean
  selectedRange?: { start: number; end: number }
  enableTouchscroll?: boolean
  game?: boolean
  showFingerLegend?: boolean
  /** A small staff next to the falling notes. */
  showStaff?: boolean
  onFingerChange?: (note: SongNote, finger: Finger | undefined) => void
  /** When practicing certain fingers: the notes to play. The others are dimmed. */
  practiceNotes?: Set<SongNote> | null
}

function CanvasRenderer({
  song,
  config,
  hand,
  handSettings,
  selectedRange,
  getTime,
  constrictView = true,
  enableTouchscroll = false,
  game = false,
  showFingerLegend = false,
  showStaff = false,
  onFingerChange,
  practiceNotes = null,
}: CanvasRendererProps) {
  const isReady = useRef(false)
  const { width, height, measureRef } = useSize()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const player = usePlayer()
  const { getNumber } = useFingerNumbers()
  const language = useLanguage()

  const fingering = config.fingering ?? 'colors'
  const transpose = config.transpose ?? 0
  const baseKeySignature = config.keySignature ?? song?.keySignature
  const keySignature = transposeKeySignature(baseKeySignature ?? 'C', transpose)
  // Callers create new settings objects on every render, so compare them by value.
  const handsKey = JSON.stringify(handSettings)
  const overridesKey = JSON.stringify(config.fingerOverrides ?? {})
  const fingers = useMemo(() => {
    if (!song || fingering === 'off') {
      return new Map()
    }
    return getFingerMap(song, JSON.parse(handsKey), transpose, JSON.parse(overridesKey))
  }, [song, fingering, handsKey, transpose, overridesKey])
  const showHandShifts = config.handShifts ?? true
  const handShifts = useMemo(
    () => (showHandShifts ? getHandShifts(fingers, transpose) : new Map()),
    [fingers, showHandShifts, transpose],
  )
  const hands: HandSettings = useMemo(() => JSON.parse(handsKey), [handsKey])
  const hasStaff = showStaff && config.visualization === 'falling-notes'
  const staff = useMemo(() => {
    if (!song || !hasStaff) {
      return null
    }
    const getHand = ({ track }: SongNote) => {
      const side = hands[track]?.hand
      const isShown = side === hand || hand === 'both'
      return isShown && (side === 'left' || side === 'right') ? side : undefined
    }
    return getStaffContent(song.items, getHand, transpose, keySignature)
  }, [song, hasStaff, hands, hand, transpose, keySignature])

  useEffect(() => {
    waitForImages().then(() => (isReady.current = true))
  })

  const canvasRect: DOMRect = useMemo(() => {
    return canvasRef.current?.getBoundingClientRect() ?? {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, height]) as DOMRect

  function renderCanvas(ctx: CanvasRenderingContext2D, { width, height }: any) {
    if (!song || !isReady.current) {
      return
    }

    const state: GivenState = {
      time: getTime(),
      visualization: config.visualization,
      noteLabels: config.noteLabels,
      language,
      coloredNotes: config.coloredNotes,
      transpose,
      windowWidth: width,
      height,
      pps,
      hands: handSettings,
      hand,
      ctx,
      items: song.items,
      constrictView: !!constrictView,
      keySignature,
      displayKeySignature: baseKeySignature ? keySignature : undefined,
      fingering,
      fingers,
      getFingerNumber: getNumber,
      handShifts,
      practiceNotes,
      staff,
      hasLegend: showFingerLegend && fingering !== 'off',
      timeSignature: song.timeSignature,
      canvasRect,
      selectedRange,
      game,
      player,
    }
    render(state)
  }

  const legend = showFingerLegend && fingering !== 'off' && song && (
    <FingerLegend
      song={song}
      fingers={fingers}
      hand={hand}
      isColored={fingering === 'colors'}
      getTime={getTime}
      practiceFingers={getActivePracticeFingers(config.practiceFingers, hand)}
    />
  )

  if (config.visualization === 'score') {
    return (
      <>
        {song && (
          <ScoreView
            song={song}
            hand={hand}
            hands={hands}
            fingers={fingers}
            fingering={fingering}
            practiceNotes={practiceNotes}
            transpose={transpose}
            keySignature={keySignature}
            getTime={getTime}
            onSeek={(time) => player.seek(time)}
            onFingerChange={onFingerChange}
          />
        )}
        {legend}
      </>
    )
  }

  return (
    <>
      <div
        className="absolute h-full w-full touch-none"
        ref={measureRef}
        onPointerMove={(e) => enableTouchscroll && touchscroll.handleMove(player, e.nativeEvent)}
        onPointerDown={(e) => enableTouchscroll && touchscroll.handleDown(player, e.nativeEvent)}
        onPointerUp={(e) => enableTouchscroll && touchscroll.handleUp(player, e.nativeEvent)}
      >
        <Canvas ref={canvasRef as LegacyRef<HTMLCanvasElement>} render={renderCanvas} />
      </div>
      {legend}
    </>
  )
}

export default CanvasRenderer
