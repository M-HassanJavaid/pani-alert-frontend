import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const originOf = (url) => (url ? new URL(url.replace(/\{s\}\./, '')).origin : '');

/** Adds a strict Content Security Policy to the built page (not in dev, where Vite needs inline scripts). */
function contentSecurityPolicy(env) {
  const tiles = env.VITE_TILE_URL
    ? originOf(env.VITE_TILE_URL).replace(
        '://',
        env.VITE_TILE_URL.includes('{s}') ? '://*.' : '://',
      )
    : '';
  const policy = [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: ${tiles}`,
    `connect-src 'self' ${originOf(env.VITE_API_URL)}`,
    "font-src 'self' data:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ]
    .map((s) => s.trim())
    .join('; ');
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: policy },
        injectTo: 'head-prepend',
      },
    ],
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxy = {
    '/api': { target: env.DEV_API_TARGET || 'http://localhost:4000', changeOrigin: false },
  };
  return {
    plugins: [react(), tailwindcss(), contentSecurityPolicy(env)],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { proxy },
    preview: { proxy },
    build: { manifest: true },
    test: {
      environment: 'jsdom',
      setupFiles: './test/setup.js',
      include: ['test/**/*.test.{js,jsx}'],
      css: false,
      maxWorkers: 3,
    },
  };
});
