import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { offline } from './scripts/offline';

// base './' keeps every asset path relative, so the same build works on
// https://<user>.github.io/<repo>/ and on any other static host. Routing uses the URL hash.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), offline()],
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 900 },
});
