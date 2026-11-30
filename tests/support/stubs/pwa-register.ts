/**
 * Stand-in for vite-plugin-pwa's `virtual:pwa-register`, which exists only in a
 * Vite build. vitest.config.ts aliases the virtual id here so a module that
 * imports it can be loaded; a test that cares replaces it with `vi.mock`.
 */
export function registerSW(): () => Promise<void> {
  return async () => {};
}
