import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  base: './', // FiveM serves the page from nui://<resource>/, so paths must be relative
  build: { target: 'chrome103', chunkSizeWarningLimit: 900 }, // chrome103 is what FiveM's browser is based on
});
