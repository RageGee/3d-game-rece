import { defineConfig } from 'vite';

// The dev server must be reachable through the Arena live-preview proxy:
// bind to 0.0.0.0 and accept any Host header.
export default defineConfig({
  // Relative asset URLs: the game must run from ANY subpath — GitHub Pages
  // project sites live at https://<user>.github.io/<repo-name>/ and the repo
  // may be renamed at any time. './' survives both; '/' does not.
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
    sourcemap: true,
    chunkSizeWarningLimit: 1200,
  },
});
