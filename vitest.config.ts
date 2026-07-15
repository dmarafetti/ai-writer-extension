import { defineConfig } from 'vitest/config';

// Note: wxt/testing's WxtVitest plugin (which fakes the chrome.* APIs via
// @webext-core/fake-browser) is incompatible with the Vite bundled by
// wxt 0.19 + current Vitest. The current tests only cover pure functions in
// lib/, so it isn't needed; re-add it (or upgrade wxt) when testing code that
// touches chrome.* APIs.
export default defineConfig({
  test: {
    environment: 'happy-dom',
  },
});
