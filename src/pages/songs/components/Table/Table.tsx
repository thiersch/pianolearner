import { DIFFICULTY_LEVELS, getDifficultyLevel, type DifficultyLevel } from '@/features/difficulty'
import { useTexts } from '@/features/i18n'
import { getSettingsId } from '@/features/persist'
import { getSongStatus, loadSongsProgress, type SongStatus } from '@/features/song-progress'
import { ChevronDown } from '@/icons'
import { SongMetadata } from '@/types'
import { formatTime } from '@/utils'
import clsx from 'clsx'
import * as React from 'react'
import { useMemo, useState } from 'react'
import { useCollator, useFilter } from 'react-aria'
import { Cell, Column, Table as RacTable, Row, TableBody, TableHeader } from 'react-aria-components'

type SongsTableProps = {
  rows: SongMetadata[]
  search: string
  onSelectRow: (id: string) => void
}

type SortState = {
  column: 'title' | 'difficulty' | 'duration'
  direction: 'ascending' | 'descending'
}

function StatusBadge({ status }: { status: SongStatus }) {
  const texts = useTexts()
  return (
    <span
      className={clsx(
        'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
        status.type === 'hard' ? 'bg-amber-100 text-amber-900' : 'bg-green-100 text-green-900',
      )}
    >
      {texts.songs.status(status)}
    </span>
  )
}

function Difficulty({ level }: { level: DifficultyLevel | undefined }) {
  const texts = useTexts().songs
  const label = level ? texts.levels[level] : texts.unknownLevel
  const count = level ? DIFFICULTY_LEVELS.indexOf(level) + 1 : 0
  return (
    <span className="flex items-center gap-2" title={label}>
      <span aria-hidden className="flex shrink-0 gap-0.5">
        {DIFFICULTY_LEVELS.map((own, i) => (
          <span
            key={own}
            className={clsx('h-3 w-1.5 rounded-sm', i < count ? 'bg-violet-600' : 'bg-gray-200')}
          />
        ))}
      </span>
      <span className="sr-only text-gray-500 sm:not-sr-only sm:truncate">{label}</span>
    </span>
  )
}

export default function Table({ rows, search, onSelectRow }: SongsTableProps) {
  const texts = useTexts().songs
  const { contains } = useFilter({ sensitivity: 'base' })
  const collator = useCollator({ numeric: true, sensitivity: 'base' })
  const [sortDescriptor, setSortDescriptor] = useState<SortState>({
    column: 'duration',
    direction: 'ascending',
  })

  const [progress] = useState(loadSongsProgress)
  const getStatus = ({ id, source }: SongMetadata) => {
    const own = progress[getSettingsId(id, source)]
    return own && getSongStatus(own)
  }

  const filtered = useMemo(() => {
    if (!search) return rows
    return rows.filter((row) => contains(row.title, search))
  }, [contains, rows, search])

  const sorted = useMemo(() => {
    const next = [...filtered]
    const { column, direction } = sortDescriptor
    next.sort((a, b) => {
      let cmp = 0
      if (column !== 'title') {
        cmp = (a[column] ?? 0) - (b[column] ?? 0)
        if (cmp === 0) {
          cmp = collator.compare(a.title, b.title)
        }
      } else {
        cmp = collator.compare(a.title, b.title)
      }
      return direction === 'descending' ? -cmp : cmp
    })
    return next
  }, [collator, filtered, sortDescriptor])

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm"
      style={{
        ['--sort-icon-gap' as any]: '1.5rem',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <RacTable
          aria-label={texts.table}
          className="flex h-full w-full flex-col text-sm"
          sortDescriptor={sortDescriptor}
          onSortChange={(descriptor) =>
            setSortDescriptor({
              column: descriptor.column as SortState['column'],
              direction: descriptor.direction as SortState['direction'],
            })
          }
        >
          <TableHeader className="table w-full table-fixed bg-gray-50">
            <Column
              id="title"
              isRowHeader
              allowsSorting
              className="border-b border-gray-200 px-4 py-2 text-left text-sm font-semibold tracking-wider text-gray-500 uppercase"
            >
              {({ sortDirection }) => (
                <div className="relative flex items-center">
                  <span className="truncate pr-[var(--sort-icon-gap)]">{texts.columnTitle}</span>
                  <span className="absolute right-0 flex h-4 w-4 items-center justify-center">
                    {sortDirection && (
                      <ChevronDown
                        className={clsx('h-4 w-4', sortDirection === 'descending' && 'rotate-180')}
                      />
                    )}
                  </span>
                </div>
              )}
            </Column>
            <Column
              id="difficulty"
              allowsSorting
              className="w-26 border-b border-gray-200 px-4 py-2 text-left text-sm font-semibold tracking-wider text-gray-500 uppercase sm:w-44"
            >
              {({ sortDirection }) => (
                <div className="relative flex items-center">
                  <span className="truncate pr-[var(--sort-icon-gap)]">{texts.columnLevel}</span>
                  <span className="absolute right-0 flex h-4 w-4 items-center justify-center">
                    {sortDirection && (
                      <ChevronDown
                        className={clsx('h-4 w-4', sortDirection === 'descending' && 'rotate-180')}
                      />
                    )}
                  </span>
                </div>
              )}
            </Column>
            <Column
              id="duration"
              allowsSorting
              className="hidden w-30 border-b border-gray-200 px-4 py-2 text-right text-sm font-semibold tracking-wider text-gray-500 uppercase sm:table-cell"
            >
              {({ sortDirection }) => (
                <div className="relative flex items-center justify-end">
                  <span className="truncate pr-[var(--sort-icon-gap)] text-right">
                    {texts.columnLength}
                  </span>
                  <span className="absolute right-0 flex h-4 w-4 items-center justify-center">
                    {sortDirection && (
                      <ChevronDown
                        className={clsx('h-4 w-4', sortDirection === 'descending' && 'rotate-180')}
                      />
                    )}
                  </span>
                </div>
              )}
            </Column>
          </TableHeader>
          <TableBody
            className="block flex-1 overflow-y-auto"
            items={sorted}
            renderEmptyState={() => <div className="p-5 text-2xl">{texts.noResults}</div>}
          >
            {(item) => {
              const status = getStatus(item)
              return (
                <Row
                  id={item.id}
                  className="table w-full table-fixed cursor-pointer text-gray-900 hover:bg-violet-50"
                  onAction={() => onSelectRow(item.id)}
                >
                  <Cell className="border-b border-gray-200 px-4 py-2">
                    <div className="flex flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-3">
                      <span className="block max-w-full truncate whitespace-nowrap">
                        {item.title}
                      </span>
                      {status && <StatusBadge status={status} />}
                    </div>
                  </Cell>
                  <Cell className="w-26 border-b border-gray-200 px-4 py-2 sm:w-44">
                    <Difficulty level={getDifficultyLevel(item.difficulty)} />
                  </Cell>
                  <Cell
                    className="hidden w-30 border-b border-gray-200 px-4 py-2 text-right text-gray-500 sm:table-cell"
                    style={{ paddingRight: 'calc(1rem + var(--sort-icon-gap))' }}
                  >
                    {formatTime(Number(item.duration))}
                  </Cell>
                </Row>
              )
            }}
          </TableBody>
        </RacTable>
      </div>
      <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
        <span>{texts.count(sorted.length)}</span>
      </div>
    </div>
  )
}

export function TableSkeleton() {
  const texts = useTexts().songs
  const rows = Array.from({ length: 8 })
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="table w-full table-fixed bg-gray-50">
          <div className="table-row">
            <div className="table-cell border-b border-gray-200 px-4 py-2 text-sm font-semibold tracking-wider text-gray-500 uppercase">
              {texts.columnTitle}
            </div>
            <div className="table-cell w-26 border-b border-gray-200 px-4 py-2 text-sm font-semibold tracking-wider text-gray-500 uppercase sm:w-44">
              {texts.columnLevel}
            </div>
            <div className="hidden w-30 border-b border-gray-200 px-4 py-2 text-right text-sm font-semibold tracking-wider text-gray-500 uppercase sm:table-cell">
              {texts.columnLength}
            </div>
          </div>
        </div>
        <div className="block flex-1 overflow-y-auto">
          {rows.map((_, index) => (
            <div key={index} className="table w-full table-fixed">
              <div className="table-row" style={{ height: '36.5px' }}>
                <div className="table-cell border-b border-gray-200 px-4 py-2 align-middle">
                  <div className="shimmer h-4 w-[65%] rounded bg-gray-200" />
                </div>
                <div className="table-cell w-26 border-b border-gray-200 px-4 py-2 align-middle sm:w-44">
                  <div className="shimmer h-4 w-12 rounded bg-gray-200" />
                </div>
                <div className="hidden w-30 border-b border-gray-200 px-4 py-2 text-right align-middle sm:table-cell">
                  <div className="shimmer ml-auto h-4 w-12 rounded bg-gray-200" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-gray-200 bg-gray-50 px-4 py-2 text-xs text-gray-500">
        <span className="shimmer h-3 w-24 rounded bg-gray-200" />
      </div>
    </div>
  )
}
