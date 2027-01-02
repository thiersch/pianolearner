import { index, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('./home/page.tsx'),
  route('about', './about/page.tsx'),
  route('ear', './ear/page.tsx'),
  route('exercises', './exercises/page.tsx'),
  route('freeplay', './freeplay/page.tsx'),
  route('history', './history/page.tsx'),
  route('notes', './notes/page.tsx'),
  route('play', './play/page.tsx'),
  route('songs', './songs/page.tsx'),
  route('training/phrases', './training/phrases/page.tsx'),
] satisfies RouteConfig
