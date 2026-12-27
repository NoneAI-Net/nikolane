import { defineConfig } from 'vite';

// `npm run dev` shows the page with live reload and takes its data from the running app.
const app = process.env.APP_URL || 'http://localhost:14080';

export default defineConfig({
  build: { emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, modulePreload: { polyfill: false },
    rolldownOptions: { input: ['index.html', 'docs/index.html'] } },
  worker: { format: 'es' },
  server: { proxy: { '^/(sandbox/)?api/': { target: app, changeOrigin: true, configure: p => p.on('proxyReq', r => { if (r.getHeader('origin')) r.setHeader('origin', app); }) } } },
});
