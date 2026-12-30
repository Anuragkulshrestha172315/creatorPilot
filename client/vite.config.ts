import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const fileEnv = process.env.CI ? {} : loadEnv(mode, process.cwd(), '');
  const apiTarget = process.env.API_TARGET ?? fileEnv.API_TARGET ?? 'http://localhost:5000';

  return {
    envDir: process.env.CI ? 'node_modules/.vite-empty-env' : undefined,
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
