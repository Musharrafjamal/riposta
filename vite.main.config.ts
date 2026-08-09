import { defineConfig } from 'vite';

// ws optionally requires the native addons bufferutil / utf-8-validate. They are
// not installed (ws falls back to pure JS), so keep them external instead of
// letting the bundler fail trying to resolve them.
// https://vitejs.dev/config
export default defineConfig({
  build: {
    rollupOptions: {
      // bufferutil/utf-8-validate: optional native ws addons (not installed).
      // pdf-parse: does a dynamic require() of its bundled pdf.js the bundler can't
      // resolve — externalize it (regex so the `pdf-parse/lib/pdf-parse.js` subpath
      // is matched too, not just the bare package) and require it at runtime.
      external: ['bufferutil', 'utf-8-validate', /^pdf-parse/],
    },
  },
});
