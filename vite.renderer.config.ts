import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Tailwind v4 runs via PostCSS (postcss.config.mjs) instead of the ESM-only
// @tailwindcss/vite plugin, which Forge's CJS config loader can't import.
// https://vitejs.dev/config
export default defineConfig({
  plugins: [react()],
});
