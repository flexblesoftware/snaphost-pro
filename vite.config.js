import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isolationHeaders = {
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Cross-Origin-Opener-Policy': 'same-origin'
};

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    headers: isolationHeaders
  },
  preview: {
    headers: isolationHeaders
  }
});
