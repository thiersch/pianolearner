import type { Synth } from './types'

/** Plays the keys of the user. Released keys go on sounding while the sustain pedal is down. */
export class KeySound {
  private held = new Set<number>()
  private ringing = new Set<number>()
  private isPedalDown = false

  constructor(private synth: Synth) {}

  press(note: number, velocity?: number) {
    // Otherwise the same note would sound twice, and the first one could no longer be stopped.
    if (this.held.has(note) || this.ringing.delete(note)) {
      this.synth.stopNote(note)
    }
    this.held.add(note)
    this.synth.playNote(note, velocity)
  }

  /** Does nothing for keys that don't sound, e.g. because they were ignored. */
  release(note: number) {
    if (!this.held.delete(note)) return
    if (this.isPedalDown) {
      this.ringing.add(note)
    } else {
      this.synth.stopNote(note)
    }
  }

  setPedal(isDown: boolean) {
    this.isPedalDown = isDown
    if (isDown) return
    this.ringing.forEach((note) => this.synth.stopNote(note))
    this.ringing.clear()
  }

  /** Silences all keys, even if they or the pedal are still down. */
  stopAll() {
    for (const note of [...this.held, ...this.ringing]) {
      this.synth.stopNote(note)
    }
    this.held.clear()
    this.ringing.clear()
  }
}
