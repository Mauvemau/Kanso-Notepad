import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { sitePagesPlugin } from './scripts/site-pages.cjs';
export default defineConfig({
  plugins: [react(), sitePagesPlugin()],
  base: './',
  server: { port: 5173, strictPort: true },
});
