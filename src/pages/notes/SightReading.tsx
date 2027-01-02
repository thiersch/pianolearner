import { useTexts } from '@/features/i18n'
import type { ReadingProgress } from '@/features/reading'
import {
  countUnknownNotes,
  getMelodyPath,
  getSuggestedSightLevel,
  GOOD_ACCURACY,
  GOOD_MELODIES,
  loadSightProgress,
  SIGHT_LEVELS,
} from '@/features/sight'
import { useState } from 'react'
import { useNavigate } from 'react-router'

/** Choose a level, then a new melody opens on the page for playing. */
export function SightReading({ reading }: { reading: ReadingProgress }) {
  const texts = useTexts().sight
  const navigate = useNavigate()
  const [progress] = useState(loadSightProgress)
  const [level, setLevel] = useState(() => getSuggestedSightLevel(progress))
  const unknownNotes = countUnknownNotes(level, reading)
  return (
    <section className="mt-10 border-t border-gray-200 pt-8">
      <h2 className="text-2xl font-semibold text-gray-900">{texts.title}</h2>
      <p className="mt-1 text-sm text-gray-600">{texts.intro(GOOD_MELODIES, GOOD_ACCURACY)}</p>
      <div role="group" aria-label={texts.level} className="mt-6 grid gap-3 sm:grid-cols-2">
        {SIGHT_LEVELS.map((option) => {
          const { title, description } = texts.levels[option.id]
          const own = progress[option.id]
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={option === level}
              onClick={() => setLevel(option)}
              className="rounded-lg border border-gray-200 bg-white p-4 text-left transition-colors hover:border-violet-400 aria-pressed:border-violet-600 aria-pressed:bg-violet-50"
            >
              <span className="font-medium text-gray-900">{title}</span>
              {own && (
                <span
                  className={`ml-2 text-sm ${own.mastered ? 'text-green-700' : 'text-gray-600'}`}
                >
                  {own.mastered ? texts.masteredMark : texts.streak(own.streak, GOOD_MELODIES)}
                </span>
              )}
              <span className="mt-1 block text-sm text-gray-600">{description}</span>
            </button>
          )
        })}
      </div>
      {unknownNotes > 0 && (
        <p className="mt-4 text-sm text-gray-700">{texts.unknownNotes(unknownNotes)}</p>
      )}
      <button
        type="button"
        onClick={() => navigate(getMelodyPath(level))}
        className="mt-6 rounded-md bg-violet-600 px-4 py-2 text-sm font-medium text-white hover:bg-violet-700"
      >
        {texts.play}
      </button>
    </section>
  )
}
