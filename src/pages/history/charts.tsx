import { useSize } from '@/hooks'
import { clamp } from '@/utils'
import { useState } from 'react'

const TOOLTIP =
  'pointer-events-none rounded-md bg-gray-900 px-2 py-1 text-xs whitespace-nowrap text-white'

type Bar = { label: string; minutes: number; title: string; text: string }

/** A round number of minutes, so that half of it is round, too. */
function getTop(minutes: number): number {
  const steps = [10, 20, 30, 60, 120, 240, 480, 960]
  return steps.find((step) => step >= minutes) ?? Math.ceil(minutes / 1200) * 1200
}

/** One bar for each week, with the details on hover or focus. */
export function WeekChart({ label, bars }: { label: string; bars: Bar[] }) {
  const [active, setActive] = useState<number>()
  const top = getTop(Math.max(...bars.map(({ minutes }) => minutes)))
  return (
    <figure className="mt-5">
      <figcaption className="text-sm text-gray-600">{label}</figcaption>
      <div className="mt-4 flex gap-2">
        <div className="relative h-36 w-7 text-right text-xs text-gray-500 tabular-nums">
          {[1, 0.5, 0].map((share) => (
            <span
              key={share}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${100 * (1 - share)}%` }}
            >
              {top * share}
            </span>
          ))}
        </div>
        <div className="relative h-36 flex-1" onPointerLeave={() => setActive(undefined)}>
          {[0, 50, 100].map((y) => (
            <div
              key={y}
              className="absolute inset-x-0 border-t border-gray-200"
              style={{ top: `${y}%` }}
            />
          ))}
          <ul className="absolute inset-0 flex">
            {bars.map(({ label, minutes, title, text }, i) => (
              <li
                key={label}
                tabIndex={0}
                aria-label={`${title}: ${text}`}
                className="relative flex flex-1 items-end justify-center outline-offset-2"
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(undefined)}
              >
                <span
                  className={`w-3/5 max-w-6 rounded-t-sm ${active === i ? 'bg-violet-800' : 'bg-violet-600'}`}
                  style={{
                    height: `${(100 * minutes) / top}%`,
                    minHeight: minutes > 0 ? 2 : 0,
                  }}
                />
                {/* Every third week is enough, and the current one is always labeled. */}
                {(bars.length - 1 - i) % 3 === 0 && (
                  <span
                    aria-hidden
                    className="absolute top-full mt-1 text-xs whitespace-nowrap text-gray-500"
                  >
                    {label}
                  </span>
                )}
                {active === i && (
                  <span
                    aria-hidden
                    className={`${TOOLTIP} absolute bottom-full z-10 mb-1 ${
                      i < bars.length / 3 ? 'left-0' : i >= (2 * bars.length) / 3 ? 'right-0' : ''
                    }`}
                  >
                    <strong className="block font-medium">{title}</strong>
                    {text}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="h-6" />
    </figure>
  )
}

type Point = { day: string; label: string; value: number }
type LineChartProps = { title: string; points: Point[]; format: (value: number) => string }

const HEIGHT = 140
const MARGIN = { top: 12, right: 44, bottom: 20, left: 44 }

/** Percentages over time. Days without a value leave a gap in time, but not in the line. */
export function LineChart({ title, points, format }: LineChartProps) {
  const { width, measureRef } = useSize()
  const [active, setActive] = useState<number>()
  const top = Math.max(100, Math.ceil(Math.max(...points.map(({ value }) => value)) / 50) * 50)
  const times = points.map(({ day }) => new Date(`${day}T12:00:00`).getTime())
  const [first, last] = [times[0], times[times.length - 1]]
  const plotWidth = Math.max(0, width - MARGIN.left - MARGIN.right)
  const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom
  const getX = (i: number) =>
    MARGIN.left + plotWidth * (first === last ? 0.5 : (times[i] - first) / (last - first))
  const getY = (value: number) => MARGIN.top + plotHeight * (1 - value / top)
  const end = points.length - 1
  // After choosing something else, there may be fewer points.
  const shown = active !== undefined ? points[active] : undefined

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    const distances = points.map((_, i) => Math.abs(getX(i) - x))
    setActive(distances.indexOf(Math.min(...distances)))
  }

  return (
    <figure className="min-w-0">
      <figcaption className="text-sm font-medium text-gray-900">{title}</figcaption>
      <div ref={measureRef} className="relative mt-1" style={{ height: HEIGHT }}>
        {width > 0 && (
          <svg
            role="img"
            aria-label={`${title}: ${points.map((p) => `${p.label} ${format(p.value)}`).join(', ')}`}
            width={width}
            height={HEIGHT}
            className="absolute touch-pan-y"
            onPointerMove={handlePointerMove}
            onPointerDown={handlePointerMove}
            onPointerLeave={() => setActive(undefined)}
          >
            {[0, top / 2, top].map((value) => (
              <g key={value}>
                <line
                  x1={MARGIN.left}
                  x2={width - MARGIN.right}
                  y1={getY(value)}
                  y2={getY(value)}
                  className="stroke-gray-200"
                />
                <text
                  x={MARGIN.left - 8}
                  y={getY(value) + 4}
                  textAnchor="end"
                  className="fill-gray-500 text-xs tabular-nums"
                >
                  {format(value)}
                </text>
              </g>
            ))}
            {shown && (
              <line
                x1={getX(active!)}
                x2={getX(active!)}
                y1={MARGIN.top}
                y2={getY(0)}
                className="stroke-gray-400"
              />
            )}
            <polyline
              points={points.map(({ value }, i) => `${getX(i)},${getY(value)}`).join(' ')}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className="stroke-violet-600"
            />
            {points.map(({ day, value }, i) =>
              // With many days, the dots would hide the line.
              points.length <= 20 || i === end || i === active ? (
                <circle
                  key={day}
                  cx={getX(i)}
                  cy={getY(value)}
                  r={i === active ? 5 : 4}
                  strokeWidth={2}
                  className="fill-violet-600 stroke-white"
                />
              ) : null,
            )}
            <text
              x={getX(end) + 8}
              y={getY(points[end].value) + 4}
              className="fill-gray-900 text-xs font-medium tabular-nums"
            >
              {format(points[end].value)}
            </text>
            <text
              x={getX(0)}
              y={HEIGHT - 4}
              textAnchor={first === last ? 'middle' : 'start'}
              className="fill-gray-500 text-xs"
            >
              {points[0].label}
            </text>
            {first !== last && (
              <text x={getX(end)} y={HEIGHT - 4} textAnchor="end" className="fill-gray-500 text-xs">
                {points[end].label}
              </text>
            )}
          </svg>
        )}
        {shown && (
          <div
            className={`${TOOLTIP} absolute -top-5 -translate-x-1/2`}
            style={{ left: clamp(getX(active!), { min: 50, max: Math.max(50, width - 50) }) }}
          >
            {shown.label}: <strong className="font-medium">{format(shown.value)}</strong>
          </div>
        )}
      </div>
    </figure>
  )
}
