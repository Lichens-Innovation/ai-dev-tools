import path from 'node:path'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

/** The shared styles load Google Fonts; an exported design loads nothing from outside, and uses the system font. */
const noRemoteFonts: Plugin = {
  name: 'no-remote-fonts',
  enforce: 'post',
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle))
      if (file.type === 'asset' && file.fileName.endsWith('.css'))
        file.source = String(file.source).replace(
          /@import\s*(?:url\()?\s*["']?https:[^"')]+["']?\s*\)?\s*;/g,
          '',
        )
  },
}

/** Play on its own (`src/player`), as static files. The studio copies them into every design it exports. */
export default defineConfig({
  root: path.resolve(import.meta.dirname, 'src/player'),
  // Relative, so the export can be served from any folder.
  base: './',
  publicDir: false,
  resolve: { tsconfigPaths: true },
  plugins: [tailwindcss(), viteReact(), noRemoteFonts],
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist/player'),
    assetsDir: 'player',
    emptyOutDir: true,
  },
})
