import { reactRouter } from '@react-router/dev/vite'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import devtoolsJson from 'vite-plugin-devtools-json'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  // Set when the app isn't served from the domain root, e.g. '/pianolearner/' on GitHub Pages.
  base: process.env.BASE_PATH ?? '/',
  plugins: [devtoolsJson(), tailwindcss(), reactRouter(), tsconfigPaths()],
  // Loaded on demand. Without this, the dev server reloads the page when the score first opens.
  optimizeDeps: { entries: ['src/**/*.tsx'], include: ['verovio/wasm', 'verovio/esm'] },
})
