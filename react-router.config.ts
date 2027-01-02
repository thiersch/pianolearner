import { join } from 'node:path'
import type { Config } from '@react-router/dev/config'
import { writeServiceWorker } from './scripts/service-worker'

export default {
  appDirectory: 'src/pages',
  ssr: false, // enable SPA mode
  basename: process.env.BASE_PATH ?? '/',
  buildEnd: ({ reactRouterConfig }) =>
    writeServiceWorker(join(reactRouterConfig.buildDirectory, 'client')),
} satisfies Config
