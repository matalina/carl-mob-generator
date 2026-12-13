import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// Arguments go straight to git, with no shell in between to mangle quotes on Windows.
function git(...args: string[]): string {
  try {
    return execFileSync('git', args, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
  } catch {
    return ''
  }
}

// Netlify sets COMMIT_REF; locally, ask git. Empty when neither is available.
function commit(): string {
  return process.env.COMMIT_REF?.slice(0, 7) || git('rev-parse', '--short', 'HEAD')
}

// Major and minor come from package.json; the patch counts the commits since the one that
// last changed package.json's version, so every push gets a new version and a bump starts
// again at .0 (the bump is 0.3.0, the next push 0.3.1). Without git history the
// package.json version is used as written.
function version(): string {
  const [major, minor] = pkg.version.split('.')
  if (git('rev-parse', '--is-shallow-repository') !== 'false') return pkg.version
  const bump = git('log', '-1', '--format=%H', '-G^\\s*"version":', '--', 'package.json')
  const count = bump ? git('rev-list', '--count', `${bump}..HEAD`) : git('rev-list', '--count', 'HEAD')
  return count ? `${major}.${minor}.${count}` : pkg.version
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    tailwindcss(),
    // Installable and offline: a service worker precaches the whole app. New versions wait
    // until the user selects Update, so a refresh never loses what they're editing.
    VitePWA({
      registerType: 'prompt',
      // The workbox glob below already precaches every icon.
      includeManifestIcons: false,
      manifest: {
        id: '/',
        name: 'Carl Forge',
        short_name: 'Carl Forge',
        description: 'Roll mobs, bosses, loot boxes and magic items for the Dungeon Crawler Carl RPG and export them to Obsidian or Crawler Forge.',
        theme_color: '#0c0a09',
        background_color: '#0c0a09',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        categories: ['games', 'utilities'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version()),
    __APP_COMMIT__: JSON.stringify(commit()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
  },
})
