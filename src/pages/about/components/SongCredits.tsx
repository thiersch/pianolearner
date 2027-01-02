import { useSongManifest } from '@/features/data/library'
import type { PropsWithChildren } from 'react'
import { Link, type LinkProps } from 'react-router'

/** Where the songs of the app come from. */
export function SongCredits({ source, license }: { source: string; license: string }) {
  const songs = useSongManifest()
    .filter((song) => song.source === 'builtin')
    .sort((a, b) => a.title.localeCompare(b.title))
  return (
    <ul className="list-disc pl-6">
      {songs.map((song) => (
        <li key={song.id} className="mb-2">
          <div className="font-semibold">{song.title}:</div>
          <div className="ml-2 flex flex-wrap gap-2">
            {song.url && <MutedLink to={song.url}>[{source}]</MutedLink>}
            {song.license && <MutedLink to={song.license}>[{license}]</MutedLink>}
          </div>
        </li>
      ))}
    </ul>
  )
}

function MutedLink({ children, ...props }: PropsWithChildren<LinkProps>) {
  return (
    <Link
      {...props}
      className="cursor-pointer text-gray-800 underline-offset-4 hover:text-gray-950 hover:underline"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </Link>
  )
}
