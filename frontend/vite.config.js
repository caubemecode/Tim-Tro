import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Cấu hình cổng phát triển và chuyển tiếp API cho cả Laptop và Mobile
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    entries: ['index.html', 'src/main.jsx'],
  },
  server: {
    port: 3000,
    strictPort: true,
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/uploads': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://127.0.0.1:5000',
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
