/**
 * URL of a file in `public/`. Adds the base path when the app isn't served from the domain root,
 * e.g. on GitHub Pages. Takes a path with a leading slash.
 */
export function assetUrl(path: string): string {
  // Undefined outside of Vite (tests and scripts).
  const base = import.meta.env.BASE_URL ?? '/'
  return base.replace(/\/$/, '') + path
}
