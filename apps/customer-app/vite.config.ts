import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 3000,
    host: true,
    fs: {
      allow: [path.resolve(__dirname, '../..')],
    },
  },
  preview: {
    port: 3000,
  },
  optimizeDeps: {
    exclude: [
      '@venue-manager/ui',
      '@venue-manager/utils',
      '@venue-manager/types',
      '@venue-manager/api-client',
    ],
  },
});
