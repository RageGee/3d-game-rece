import { defineConfig } from 'vite';

// The dev server must be reachable through the Arena live-preview proxy:
// bind to 0.0.0.0 and accept any Host header.
//
// `base: './'` keeps asset URLs relative so the identical build works at the
// preview root AND under GitHub Pages' /3d-game-rece/ subpath.
// The production build lands in docs/ (the repo's published Pages folder),
// keeping Markdown design docs alongside index.html + assets + data.
export default defineConfig({
  base: './',
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: {
    host: true,
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
    outDir: 'docs',
    emptyOutDir: false,
  },
});
