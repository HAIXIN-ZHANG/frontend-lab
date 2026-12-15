import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4198/',
    channel: 'chrome',
    reducedMotion: 'reduce',
  },
  webServer: {
    command: 'pnpm preview --host 127.0.0.1 --port 4198 --strictPort',
    url: 'http://127.0.0.1:4198/',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
  ],
})
