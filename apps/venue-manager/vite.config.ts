import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    // Prefer a single React instance across workspace packages
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 3001,
    host: true,
    fs: {
      allow: [path.resolve(__dirname, '../..')],
    },
  },
  preview: {
    port: 3001,
  },
  optimizeDeps: {
    // Do NOT prebundle workspace UI — new exports (WorkspaceShell) break when cached
    exclude: [
      '@venue-manager/ui',
      '@venue-manager/utils',
      '@venue-manager/types',
      '@venue-manager/api-client',
    ],
  },
});
