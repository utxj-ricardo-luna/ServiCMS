import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Un único .env en la raíz del repositorio para backend y frontend.
// Solo las variables VITE_* se exponen al bundle del navegador.
export default defineConfig({
  plugins: [react()],
  envDir: '..',
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: true },
      '/media': { target: 'http://localhost:4000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
