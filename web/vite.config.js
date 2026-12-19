import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const apiProxy = { '/api': { target: 'http://127.0.0.1:3000' } };

export default defineConfig({
  plugins: [vue()],
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: apiProxy },
  build: { chunkSizeWarningLimit: 700 },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, proxy: apiProxy },
});
