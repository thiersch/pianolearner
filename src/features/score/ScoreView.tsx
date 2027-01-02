import {
  Finger,
  FINGER_COLORS,
  FINGER_NAMES,
  FingeringMode,
  FingerMap,
  FINGERS,
  getFingerTextColor,
  useFingerNumbers,
} from '@/features/fingering'
import type { KEY_SIGNATURE } from '@/features/theory'
import { useSize } from '@/hooks'
import type { Hand, HandSettings, Song, SongNote } from '@/types'
import { MouseEvent, useEffect, useMemo, useRef, useState } from 'react'
import { engrave } from './engrave'
import { createScore } from './musicxml'

type ScoreViewProps = {
  song: Song
  hand: Hand
  practiceNotes: Set<SongNote> | null
  hands: HandSettings
  fingers: FingerMap
  fingering: FingeringMode
  transpose: number
  keySignature: KEY_SIGNATURE
  getTime: () => number
  onSeek: (time: number) => void
  onFingerChange?: (note: SongNote, finger: Finger | undefined) => void
}

/** Where the cursor has to be at a point in time, relative to the scrolled content. */
type Stop = { time: number; x: number; top: number; height: number; right: number }
type Engraving = { pages: string[]; notesById: Map<string, SongNote> }

const PLAYING_CLASS = 'is-playing'

function getStops(content: HTMLElement, notesById: Map<string, SongNote>): Stop[] {
  const origin = content.getBoundingClientRect()
  const stops = new Map<number, Stop>()
  for (const system of content.querySelectorAll('g.system')) {
    const box = system.getBoundingClientRect()
    for (const element of system.querySelectorAll('g.note')) {
      const note = notesById.get(element.id)
      // Ids with a dash are the continuation of a tied note.
      if (!note || element.id.includes('-')) continue
      const head = (element.querySelector('.notehead') ?? element).getBoundingClientRect()
      const x = head.left + head.width / 2 - origin.left
      const stop = stops.get(note.time)
      if (stop) {
        stop.x = Math.min(stop.x, x)
      } else {
        stops.set(note.time, {
          time: note.time,
          x,
          top: box.top - origin.top,
          height: box.height,
          right: box.right - origin.left,
        })
      }
    }
  }
  return [...stops.values()].sort((a, b) => a.time - b.time)
}

export function ScoreView(props: ScoreViewProps) {
  const { song, hand, hands, fingers, fingering, transpose, keySignature } = props
  const { practiceNotes } = props
  const { getTime, onSeek, onFingerChange } = props
  const { width, measureRef } = useSize()
  const { getNumber } = useFingerNumbers()
  const scrollRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const cursorRef = useRef<HTMLDivElement>(null)
  const [engraving, setEngraving] = useState<Engraving | null>(null)
  const [error, setError] = useState(false)
  const [selected, setSelected] = useState<{ note: SongNote; x: number; y: number } | null>(null)

  const score = useMemo(
    () =>
      createScore(song, { hands, transpose, keySignature, fingers, getFingerNumber: getNumber }),
    [song, hands, transpose, keySignature, fingers, getNumber],
  )

  const pageWidth = Math.floor(width) - 48
  useEffect(() => {
    if (pageWidth <= 0 || !score.xml) return
    let isStale = false
    // Resizing the window would otherwise engrave the whole song on every pixel.
    const timeout = setTimeout(() => {
      engrave(score.xml, pageWidth)
        .then((pages) => {
          if (isStale) return
          setError(false)
          setEngraving({ pages, notesById: score.notesById })
        })
        .catch((e) => {
          console.error(e)
          if (!isStale) setError(true)
        })
    }, 100)
    return () => {
      isStale = true
      clearTimeout(timeout)
    }
  }, [score, pageWidth])

  const markup = useMemo(() => ({ __html: engraving?.pages.join('') ?? '' }), [engraving])

  // Color the notes and their finger numbers.
  useEffect(() => {
    const content = contentRef.current
    if (!content || !engraving) return
    const getColor = (note?: SongNote) => {
      const assignment = note && fingers.get(note)
      return fingering === 'colors' && assignment
        ? FINGER_COLORS[assignment.hand][assignment.finger]
        : ''
    }
    for (const element of content.querySelectorAll<SVGElement>('g.note')) {
      const note = engraving.notesById.get(element.id)
      if (!note) continue
      const noteHand = hands[note.track]?.hand
      element.style.setProperty('--note-color', getColor(note) || 'currentColor')
      const isActive =
        (hand === 'both' || hand === noteHand) && (!practiceNotes || practiceNotes.has(note))
      element.style.opacity = isActive ? '' : '0.3'
    }
    for (const element of content.querySelectorAll<SVGElement>('g.fing')) {
      const note = engraving.notesById.get((element.dataset.startid ?? '').replace('#', ''))
      element.style.fill = getColor(note)
      element.style.opacity = practiceNotes && note && !practiceNotes.has(note) ? '0.3' : ''
    }
  }, [engraving, fingers, fingering, hand, hands, practiceNotes])

  // Move the cursor.
  useEffect(() => {
    const content = contentRef.current
    const cursor = cursorRef.current
    const scroller = scrollRef.current
    if (!content || !cursor || !scroller || !engraving) return

    const stops = getStops(content, engraving.notesById)
    const elements = new Map<SongNote, Element[]>()
    for (const [id, note] of engraving.notesById) {
      const element = content.querySelector(`[id="${id}"]`)
      if (element) elements.set(note, [...(elements.get(note) ?? []), element])
    }
    let playing = new Set<SongNote>()
    let lastTop = -1
    let frame = 0

    const update = () => {
      frame = requestAnimationFrame(update)
      if (stops.length === 0) return
      const time = getTime()

      let low = 0
      let high = stops.length - 1
      while (low < high) {
        const mid = Math.ceil((low + high) / 2)
        if (stops[mid].time <= time + 0.001) low = mid
        else high = mid - 1
      }
      const stop = stops[low]
      const next = stops[low + 1]
      let x = stop.x
      if (next && time > stop.time) {
        const progress = Math.min(1, (time - stop.time) / (next.time - stop.time))
        x += ((next.top === stop.top ? next.x : stop.right) - stop.x) * progress
      }
      cursor.style.transform = `translate(${x}px, ${stop.top}px)`
      cursor.style.height = `${stop.height}px`

      if (stop.top !== lastTop) {
        const offset = Math.max(0, (scroller.clientHeight - stop.height) / 3)
        scroller.scrollTo({ top: stop.top - offset, behavior: lastTop < 0 ? 'auto' : 'smooth' })
        lastTop = stop.top
      }

      const now = new Set<SongNote>()
      for (const note of song.notes) {
        if (note.time > time + 0.001) break
        if (time < note.time + note.duration) now.add(note)
      }
      for (const note of playing) {
        if (!now.has(note)) elements.get(note)?.forEach((e) => e.classList.remove(PLAYING_CLASS))
      }
      for (const note of now) {
        if (!playing.has(note)) elements.get(note)?.forEach((e) => e.classList.add(PLAYING_CLASS))
      }
      playing = now
    }
    update()
    return () => cancelAnimationFrame(frame)
    // getTime is a new function on every render, but always reads from the same player.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engraving, song])

  const handleClick = (e: MouseEvent) => {
    const element = (e.target as Element).closest('g.note')
    const note = element && engraving?.notesById.get(element.id)
    if (!note || !contentRef.current) {
      setSelected(null)
      return
    }
    const origin = contentRef.current.getBoundingClientRect()
    const box = (element.querySelector('.notehead') ?? element).getBoundingClientRect()
    setSelected({
      note,
      x: Math.min(Math.max(box.left + box.width / 2 - origin.left, 130), origin.width - 130),
      y: box.bottom - origin.top + 10,
    })
  }

  const assignment = selected ? fingers.get(selected.note) : undefined
  const selectedHand = selected && hands[selected.note.track]?.hand
  const changeFinger = (finger: Finger | undefined) => {
    onFingerChange?.(selected!.note, finger)
    setSelected(null)
  }

  return (
    <div ref={measureRef} className="absolute h-full w-full bg-white">
      <style>{`
        .score-page g.note { cursor: pointer; }
        .score-page g.note .notehead { fill: var(--note-color, currentColor); color: var(--note-color, currentColor); }
        .score-page g.note.${PLAYING_CLASS} .notehead { stroke: var(--note-color, currentColor); stroke-width: 70px; }
        .score-page g.fing { font-weight: bold; }
      `}</style>
      <div ref={scrollRef} className="h-full overflow-y-auto">
        <div className="relative mx-6 pt-32 pb-[40vh] text-black" onClick={handleClick}>
          <div ref={contentRef} className="relative">
            <div
              ref={cursorRef}
              className="pointer-events-none absolute top-0 left-0 -ml-2 w-4 rounded bg-violet-500/25"
            />
            <div className="score-page" dangerouslySetInnerHTML={markup} />
            {selected && (
              <div
                className="absolute z-20 flex w-[260px] -translate-x-1/2 flex-col gap-2 rounded-lg border border-gray-200 bg-white p-3 text-sm shadow-xl"
                style={{ left: selected.x, top: selected.y }}
                onClick={(e) => e.stopPropagation()}
              >
                {onFingerChange &&
                  fingering !== 'off' &&
                  selectedHand &&
                  selectedHand !== 'none' && (
                    <div className="flex items-center gap-1.5">
                      {FINGERS.map((finger) => (
                        <button
                          key={finger}
                          type="button"
                          title={FINGER_NAMES[finger]}
                          aria-pressed={assignment?.finger === finger}
                          className="size-8 rounded-full font-bold ring-offset-2 aria-pressed:ring-2 aria-pressed:ring-black"
                          style={{
                            backgroundColor:
                              FINGER_COLORS[selectedHand as 'left' | 'right'][finger],
                            color: getFingerTextColor(selectedHand as 'left' | 'right'),
                          }}
                          onClick={() => changeFinger(finger)}
                        >
                          {getNumber(finger)}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={!assignment?.isManual}
                        className="ml-auto rounded px-1 text-gray-700 hover:underline disabled:text-gray-300"
                        onClick={() => changeFinger(undefined)}
                      >
                        Auto
                      </button>
                    </div>
                  )}
                <button
                  type="button"
                  className="rounded-md bg-gray-100 px-2 py-1.5 text-gray-800 hover:bg-gray-200"
                  onClick={() => {
                    onSeek(selected.note.time)
                    setSelected(null)
                  }}
                >
                  Play from here
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      {!engraving && (
        <div className="absolute inset-0 flex items-center justify-center text-gray-500">
          {error
            ? 'This song could not be engraved.'
            : score.xml
              ? 'Engraving score…'
              : 'This song has no notes to engrave.'}
        </div>
      )}
    </div>
  )
}
