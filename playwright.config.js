import { defineConfig, devices } from '@playwright/test';

const API = 'http://localhost:4100';
const WEB = 'http://localhost:4173';

export default defineConfig({
  testDir: './e2e',
  // The tests share one database, so they run one at a time.
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: 'list',
  use: {
    baseURL: WEB,
    ...devices['Pixel 5'],
    // Pages fade in; without this, colours would be measured halfway through.
    contextOptions: { reducedMotion: 'reduce' },
    // Uses a browser that is already installed. Set E2E_BROWSER=msedge for Edge.
    channel: process.env.E2E_BROWSER ?? 'chrome',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: 'node ../backend/test/e2e-server.js',
      url: `${API}/health`,
      timeout: 90_000,
      env: { PORT: '4100', APP_URL: WEB },
    },
    {
      // The production build, so the content security policy is tested too.
      command:
        'npx vite build --outDir node_modules/.e2e && npx vite preview --outDir node_modules/.e2e --port 4173 --strictPort',
      url: WEB,
      timeout: 90_000,
      env: { DEV_API_TARGET: API },
    },
  ],
});
