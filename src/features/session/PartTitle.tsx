import { useSongManifest } from '@/features/data/library'
import { EAR_LEVELS } from '@/features/ear'
import { getExercise } from '@/features/exercises'
import { useExerciseTexts } from '@/features/exercises/texts'
import { useTexts } from '@/features/i18n'
import { READING_LEVELS } from '@/features/reading'
import { getLevelOfSong } from '@/features/sight'
import type { SessionPart } from './session'

export function PartTitle({ part }: { part: SessionPart }) {
  const songs = useSongManifest()
  const getText = useExerciseTexts()
  const texts = useTexts()
  const { levels } = texts.notes
  const sightLevel = part.kind === 'sight' ? getLevelOfSong(part.id) : undefined
  if (sightLevel) return <>{texts.sight.levels[sightLevel.id].title}</>
  const level =
    part.kind === 'reading' ? READING_LEVELS.find(({ id }) => id === part.id) : undefined
  if (level) return <>{levels[level.id].title}</>
  const earLevel = part.kind === 'ear' ? EAR_LEVELS.find(({ id }) => id === part.id) : undefined
  if (earLevel) return <>{texts.ear.levels[earLevel.id].title}</>
  const exercise = part.source === 'builtin' ? getExercise(part.id) : undefined
  const song = songs.find(({ id, source }) => id === part.id && source === part.source)
  return <>{exercise ? getText(exercise).title : (song?.title ?? part.id)}</>
}
