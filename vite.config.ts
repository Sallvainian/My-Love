import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { visualizer } from 'rollup-plugin-visualizer';
import checker from 'vite-plugin-checker';
import pkg from './package.json' with { type: 'json' };

// `--mode test` (dev:local, Playwright's dev server) must reach local Supabase.
// Vite lets process.env override .env.test, and a shell that loads the
// project's fnox secrets (mise's fnox-env) carries the hosted URL and key, so
// dev:local signed in against the hosted project. A plugin's config hook runs
// before Vite reads the env files, so it drops an inherited pair that is not
// local there; the local pair playwright.config.ts sets is kept.
const localSupabaseInTestMode: Plugin = {
  name: 'local-supabase-in-test-mode',
  config(_config, { mode }) {
    const url = process.env.VITE_SUPABASE_URL;
    if (mode !== 'test' || url === undefined) return;
    if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url)) return;
    delete process.env.VITE_SUPABASE_URL;
    delete process.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY;
  },
};

// https://vite.dev/config/
export default defineConfig(() => ({
  // Cloudflare Workers serves the app from the root of its own origin
  // (wrangler.jsonc), so production and development share one base.
  base: '/',
  // The About row in Settings shows this; declared in src/vite-env.d.ts.
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    // Names the build for live updates: deploy.yml publishes the same value as
    // the live-update file's version, and the native shell downloads a bundle
    // only when the two differ. A local build never matches a published one.
    __BUILD_ID__: JSON.stringify(process.env.GITHUB_SHA ?? `local-${Date.now()}`),
  },
  build: {
    sourcemap: false,
    // Vite 8 bundles with Rolldown, which dropped the object form of
    // `output.manualChunks` and deprecated `rollupOptions` in favour of
    // `rolldownOptions`. `codeSplitting.groups` is the replacement: each group
    // keeps the chunk name the object form produced, and `includeDependenciesRecursively`
    // (on by default) still drags each package's own dependency subtree along with it.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // React core. The trailing separator in the alternation is load-bearing —
            // a bare `react` would also swallow react-window and react-window-infinite-loader.
            { name: 'vendor-react', test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/ },
            // Supabase (heavy, used mostly in settings/admin)
            {
              name: 'vendor-supabase',
              test: /[\\/]node_modules[\\/]@supabase[\\/]supabase-js[\\/]/,
            },
            // State management + storage
            { name: 'vendor-state', test: /[\\/]node_modules[\\/](zustand|idb|zod)[\\/]/ },
            // Animations (optional, can be lazy loaded)
            {
              name: 'vendor-animation',
              test: /[\\/]node_modules[\\/](?:motion|framer-motion)[\\/]/,
            },
            // Icons - tree-shakeable, but benefit from caching as separate chunk
            { name: 'vendor-icons', test: /[\\/]node_modules[\\/]lucide-react[\\/]/ },
          ],
        },
      },
    },
  },
  plugins: [
    localSupabaseInTestMode,
    react(),
    checker({ typescript: true }),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      srcDir: 'src',
      filename: 'sw.ts',
      strategies: 'injectManifest',
      // With injectManifest, THIS is where precache config goes (not workbox section)
      // All runtime caching is handled in sw.ts
      injectManifest: {
        // Precache JS, CSS, and static assets, plus the root index.html and no other HTML.
        // index.html is the saved page the worker serves offline or after the 3 s
        // network timeout: each worker's own copy always matches the files that
        // worker holds. Online navigations still go to the network first, because
        // the navigation route in sw.ts is registered before the precache route
        // (see the comment there).
        globPatterns: ['**/*.{js,css,png,jpg,jpeg,svg,woff2,ico}', 'index.html'],
        globIgnores: ['**/*.map'],
      },
      devOptions: {
        enabled: false,
        type: 'module',
      },
      includeAssets: ['icons/*.png', 'fonts/*.woff2'],
      manifest: {
        name: 'My Love - Daily Reminders',
        short_name: 'My Love',
        description: 'Daily love notes and memories',
        // The kit page background (--kit-page in src/index.css). The manifest
        // takes one value, so the launch splash stays light in dark mode; the
        // browser and status bar follow the scheme via the theme-color metas
        // in index.html.
        theme_color: '#fdf4f7',
        background_color: '#fdf4f7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
      },
      // NOTE: workbox section is intentionally omitted
      // With strategies: 'injectManifest', workbox options like runtimeCaching,
      // navigateFallback, skipWaiting, etc. are IGNORED.
      // All runtime caching behavior is controlled in sw.ts
    }),
    visualizer({
      // Written into the build's own output folder (dist/ for `npm run build`), so a
      // test build into another --outDir never touches dist/.
      emitFile: true,
      filename: 'stats.html',
      gzipSize: true,
      brotliSize: true,
    }),
  ],
}));
