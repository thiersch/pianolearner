import type { Question } from '@/features/ear'
import type { Synth } from '@/features/synth'
import { useEffect, useRef, useState } from 'react'

const NOTE_MS = 700
const CHORD_MS = 1600
const VELOCITY = 80

/** Plays questions. Keys should be ignored while it's playing, and silenced in `onStart`. */
export function useQuestionSound(synth: Synth, onStart: () => void) {
  const [isPlaying, setPlaying] = useState(false)
  const isPlayingRef = useRef(false)
  /** The notes of the question that sound right now. */
  const sounding = useRef(new Set<number>())
  const stopRef = useRef(() => {})

  const change = (isPlaying: boolean) => {
    isPlayingRef.current = isPlaying
    setPlaying(isPlaying)
  }

  const startNote = (note: number) => {
    sounding.current.add(note)
    synth.playNote(note, VELOCITY)
  }
  const stopNote = (note: number) => {
    sounding.current.delete(note)
    synth.stopNote(note)
  }

  const stop = () => stopRef.current()

  const play = ({ notes, isChord }: Question, delay = 0) => {
    stop()
    const timeouts: ReturnType<typeof setTimeout>[] = []
    const at = (ms: number, action: () => void) => timeouts.push(setTimeout(action, delay + ms))
    at(0, onStart)
    notes.forEach((note, i) => {
      const start = isChord ? 0 : i * NOTE_MS
      at(start, () => startNote(note))
      at(start + (isChord ? CHORD_MS : NOTE_MS), () => stopNote(note))
    })
    at(isChord ? CHORD_MS : notes.length * NOTE_MS, () => change(false))
    stopRef.current = () => {
      timeouts.forEach(clearTimeout)
      sounding.current.forEach(stopNote)
      change(false)
    }
    change(true)
  }

  // Nothing may go on sounding after leaving the page.
  useEffect(() => () => stopRef.current(), [])

  return { isPlaying, isPlayingRef, play, stop }
}
