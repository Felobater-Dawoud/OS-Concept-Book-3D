import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three';
          if (
            id.includes('node_modules/postprocessing/') ||
            id.includes('node_modules/n8ao/') ||
            id.includes('node_modules/@react-three/')
          ) {
            return 'r3f';
          }
          if (id.includes('node_modules/framer-motion/')) return 'motion';
          if (id.includes('node_modules/lucide-react/')) return 'icons';
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
