import { build } from 'vite'

// Classic scripts work in the player's opaque sandbox without cross-origin
// module requests or relaxing CORS on the site's development server.
await build({
  configFile: false, publicDir: false, logLevel: 'warn',
  build: {
    outDir: 'public', emptyOutDir: false,
    lib: { entry: 'src/boot.ts', formats: ['iife'], name: 'boot', fileName: () => 'boot.js' },
  },
})
