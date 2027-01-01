import { AppBar, MarketingFooter } from '@/components'
import { Switch } from '@/components/Switch'
import { EXERCISE_GROUPS, exercises, GROUP_VIDEOS, type Exercise } from '@/features/exercises'
import { FINGER_COLORS, getFingerTextColor } from '@/features/fingering'
import { usePersistedState } from '@/features/persist'
import { useState } from 'react'
import { Link } from 'react-router'

export default function ExercisesPage() {
  const [hasRandomPart, setHasRandomPart] = usePersistedState('exercises/random-part', false)
  // A new random part with every visit, but the same one after reloading an exercise.
  const [seed] = useState(() => Date.now() % 1_000_000)
  return (
    <>
      <title>Finger exercises</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-6">
          <h2 className="text-2xl font-semibold text-gray-900">Finger exercises</h2>
          <p className="mt-1 text-sm text-gray-600">
            Every exercise comes with its proper fingering. Start slowly, change the speed in the
            settings, and take a break if your hand gets tired.
          </p>
          <Switch className="mt-4" size="md" isSelected={hasRandomPart} onChange={setHasRandomPart}>
            Add a random part with the same fingers at the end
          </Switch>
          {EXERCISE_GROUPS.map((group) => (
            <section key={group} className="mt-8">
              <h3 className="text-lg font-medium text-gray-900">{group}</h3>
              {GROUP_VIDEOS[group] && (
                <p className="text-sm text-gray-600">
                  Based on ideas from{' '}
                  <a
                    href={GROUP_VIDEOS[group]}
                    target="_blank"
                    rel="noreferrer"
                    className="text-violet-700 underline"
                  >
                    this video by Zach Evans
                  </a>
                </p>
              )}
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {exercises
                  .filter((exercise) => exercise.group === group)
                  .map((exercise) => (
                    <ExerciseCard
                      key={exercise.id}
                      exercise={exercise}
                      randomSeed={hasRandomPart ? seed : undefined}
                    />
                  ))}
              </div>
            </section>
          ))}
        </div>
        <MarketingFooter />
      </div>
    </>
  )
}

function ExerciseCard({ exercise, randomSeed }: { exercise: Exercise; randomSeed?: number }) {
  const random = randomSeed === undefined ? '' : `&random=${randomSeed}`
  const side = exercise.right.length > 0 ? 'right' : 'left'
  return (
    <Link
      to={`/play?source=builtin&id=${exercise.id}${random}`}
      className="flex flex-col rounded-md border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:border-violet-400"
    >
      <span className="font-medium text-gray-900">{exercise.title}</span>
      <span className="mt-1 mb-3 text-sm text-gray-600">{exercise.description}</span>
      <span aria-hidden className="mt-auto flex gap-1">
        {exercise[side].slice(0, 8).map(({ finger }, i) => (
          <span
            key={i}
            className="flex size-5 items-center justify-center rounded-full text-[11px] font-bold"
            style={{
              backgroundColor: FINGER_COLORS[side][finger],
              color: getFingerTextColor(side),
            }}
          >
            {finger}
          </span>
        ))}
      </span>
    </Link>
  )
}
