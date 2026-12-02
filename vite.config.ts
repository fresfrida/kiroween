/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vite.dev/config/
// GitHub project Pages serve from https://fresfrida.github.io/kiroween/, so the
// Pages build needs base '/kiroween/'. Only the deploy-preview workflow sets
// PAGES_BASE, so local `npm run dev` and the dev/main CI build keep '/' and are
// unaffected.
export default defineConfig({
  base: process.env.PAGES_BASE ?? '/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
