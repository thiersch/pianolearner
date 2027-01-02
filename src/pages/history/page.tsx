import { AppBar, MarketingFooter } from '@/components'
import { useSongManifest } from '@/features/data/library'
import { getExercise } from '@/features/exercises'
import { useExerciseTexts } from '@/features/exercises/texts'
import {
  FINGER_COLORS,
  getFingerTextColor,
  useFingerNumbers,
  type Finger,
} from '@/features/fingering'
import {
  combineDevices,
  FINGER_DAYS,
  getFingerTrends,
  getItems,
  getWeeks,
  loadHistory,
  type FingerTrend,
  type ItemHistory,
} from '@/features/history'
import { getLocale, useLanguage, useTexts } from '@/features/i18n'
import { getSettingsId } from '@/features/persist'
import { loadStreak } from '@/features/session'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { LineChart, WeekChart } from './charts'

const WEEKS = 12
const CARD = 'mt-6 rounded-lg border border-gray-200 bg-white p-5'

export default function HistoryPage() {
  const allTexts = useTexts()
  const texts = allTexts.history
  const formatDay = useDayFormat()
  const [now] = useState(() => Date.now())
  const [days] = useState(() => combineDevices(loadHistory()))
  const weeks = getWeeks(days, now, WEEKS)
  const streak = loadStreak()
  const totalSeconds = Object.values(days).reduce((sum, { seconds }) => sum + seconds, 0)
  const thisWeek = weeks[WEEKS - 1]
  const isEmpty = Object.keys(days).length === 0
  return (
    <>
      <title>{texts.title}</title>
      <div className="flex min-h-screen w-full flex-col bg-gray-50">
        <AppBar />
        <div className="mx-auto w-full max-w-(--breakpoint-lg) flex-1 p-6">
          <Link
            to="/exercises"
            className="inline-flex items-center gap-1 text-sm text-violet-700 hover:underline"
          >
            <ArrowLeft aria-hidden className="size-4" />
            {allTexts.exercises.title}
          </Link>
          <h2 className="mt-3 text-2xl font-semibold text-gray-900">{texts.title}</h2>
          <p className="mt-1 text-sm text-gray-600">{isEmpty ? texts.empty : texts.intro}</p>
          {!isEmpty && (
            <>
              <section className={CARD}>
                <h3 className="text-lg font-medium text-gray-900">{texts.time}</h3>
                <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-3">
                  <Stat label={texts.thisWeek} value={texts.duration(thisWeek.seconds)} />
                  <Stat label={texts.total} value={texts.duration(totalSeconds)} />
                  <Stat label={texts.streak} value={texts.days(streak)} />
                </dl>
                <WeekChart
                  label={texts.perWeek}
                  bars={weeks.map(({ start, seconds, days }, i) => ({
                    label: formatDay(start),
                    minutes: seconds / 60,
                    title: i === WEEKS - 1 ? texts.thisWeek : texts.weekOf(formatDay(start)),
                    text: `${texts.duration(seconds)} · ${texts.practiceDays(days)}`,
                  }))}
                />
              </section>
              <ItemSection items={getItems(days)} />
              <FingerSection trends={getFingerTrends(days, now)} />
            </>
          )}
        </div>
        <MarketingFooter />
      </div>
    </>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-gray-600">{label}</dt>
      <dd className="text-2xl font-semibold text-gray-900">{value}</dd>
    </div>
  )
}

/** E.g. '2. Jan.' */
function useDayFormat() {
  const language = useLanguage()
  const format = new Intl.DateTimeFormat(getLocale(language), { day: 'numeric', month: 'short' })
  return (day: string) => format.format(new Date(`${day}T12:00:00`))
}

/** Songs may be gone, e.g. if their folder was removed. Then the file name has to do. */
function useItemTitle() {
  const songs = useSongManifest()
  const getText = useExerciseTexts()
  const titles = new Map(songs.map(({ id, source, title }) => [getSettingsId(id, source), title]))
  return (id: string) => {
    const exercise = getExercise(id)
    return exercise
      ? getText(exercise).title
      : (titles.get(id) ?? id.replace(/^.*\//, '').replace(/\.midi?$/, ''))
  }
}

function ItemSection({ items }: { items: ItemHistory[] }) {
  const allTexts = useTexts()
  const texts = allTexts.history
  const formatDay = useDayFormat()
  const getTitle = useItemTitle()
  const [chosenId, setChosenId] = useState<string>()
  const item = items.find(({ id }) => id === chosenId) ?? items[0]
  const groups = [
    { label: texts.exercises, items: items.filter(({ id }) => getExercise(id)) },
    { label: texts.songs, items: items.filter(({ id }) => !getExercise(id)) },
  ]
  const points = item?.points ?? []
  const getChartPoints = (getValue: (point: ItemHistory['points'][number]) => number | undefined) =>
    points.flatMap((point) => {
      const value = getValue(point)
      return value === undefined ? [] : [{ day: point.day, label: formatDay(point.day), value }]
    })
  const accuracy = getChartPoints((point) => point.accuracy)
  const tempo = getChartPoints((point) => point.speed)
  return (
    <section className={CARD}>
      <h3 className="text-lg font-medium text-gray-900">{texts.items}</h3>
      {!item ? (
        <p className="mt-1 text-sm text-gray-600">{texts.noItems}</p>
      ) : (
        <>
          <p className="mt-1 text-sm text-gray-600">{texts.itemsIntro}</p>
          <select
            aria-label={texts.choose}
            value={item.id}
            onChange={(e) => setChosenId(e.target.value)}
            className="mt-3 max-w-full rounded-md border border-gray-300 bg-white px-2 py-1 text-sm"
          >
            {groups
              .filter((group) => group.items.length > 0)
              .map((group) => (
                <optgroup key={group.label} label={group.label}>
                  {group.items.map(({ id }) => (
                    <option key={id} value={id}>
                      {getTitle(id)}
                    </option>
                  ))}
                </optgroup>
              ))}
          </select>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <LineChart title={texts.accuracy} points={accuracy} format={allTexts.percent} />
            {tempo.length > 0 ? (
              <LineChart title={texts.tempo} points={tempo} format={allTexts.percent} />
            ) : (
              <p className="text-sm text-gray-600">{texts.noTempo}</p>
            )}
          </div>
          <details className="mt-4 text-sm text-gray-700">
            <summary className="cursor-pointer">{texts.table}</summary>
            <table className="mt-2 w-full max-w-md tabular-nums">
              <thead>
                <tr className="text-left text-gray-600">
                  {[texts.day, texts.runs, texts.accuracy, texts.tempo].map((title) => (
                    <th key={title} className="py-1 pr-4 font-medium">
                      {title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...points].reverse().map(({ day, runs, accuracy, speed }) => (
                  <tr key={day} className="border-t border-gray-100">
                    <td className="py-1 pr-4 whitespace-nowrap">{formatDay(day)}</td>
                    <td className="py-1 pr-4">{runs}</td>
                    <td className="py-1 pr-4">{allTexts.percent(accuracy)}</td>
                    <td className="py-1 pr-4">
                      {speed === undefined ? texts.waited : allTexts.percent(speed)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  )
}

function FingerSection({ trends }: { trends: FingerTrend[] }) {
  const texts = useTexts().history
  const most = Math.max(10, ...trends.map(({ recent = 0 }) => recent))
  const hasTrend = trends.some(({ recent }) => recent !== undefined)
  return (
    <section className={CARD}>
      <h3 className="text-lg font-medium text-gray-900">{texts.fingers}</h3>
      <p className="mt-1 text-sm text-gray-600">
        {hasTrend ? texts.fingersIntro(FINGER_DAYS / 7) : texts.noFingers}
      </p>
      {hasTrend && (
        <div className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
          {(['left', 'right'] as const).map((hand) => (
            <ul key={hand} className="flex flex-col gap-3">
              {trends
                .filter(({ key }) => key.startsWith(hand))
                .map((trend) => (
                  <FingerRow key={trend.key} trend={trend} most={most} />
                ))}
            </ul>
          ))}
        </div>
      )}
    </section>
  )
}

function FingerRow({ trend, most }: { trend: FingerTrend; most: number }) {
  const allTexts = useTexts()
  const texts = allTexts.history
  const { getNumber } = useFingerNumbers()
  const [hand, number] = trend.key.split('-') as ['left' | 'right', string]
  const finger = Number(number) as Finger
  const { recent, before } = trend
  return (
    <li className="grid grid-cols-[1.5rem_1fr_5rem] items-center gap-x-2 text-sm text-gray-700">
      <span
        className="flex size-6 items-center justify-center rounded-full text-xs font-bold"
        style={{ backgroundColor: FINGER_COLORS[hand][finger], color: getFingerTextColor(hand) }}
      >
        {getNumber(finger)}
      </span>
      <span>{allTexts.fingerRow({ hand, finger })}</span>
      <span className="text-right font-medium text-gray-900 tabular-nums">
        {recent === undefined ? '–' : allTexts.percent(recent)}
      </span>
      <span aria-hidden className="col-start-2 mt-1 h-1.5 rounded-full bg-gray-100">
        <span
          className="block h-full rounded-full bg-violet-600"
          style={{ width: `${(100 * (recent ?? 0)) / most}%` }}
        />
      </span>
      <span className="text-right text-xs text-gray-600 tabular-nums">
        {recent !== undefined && before !== undefined && texts.before(before)}
      </span>
    </li>
  )
}
