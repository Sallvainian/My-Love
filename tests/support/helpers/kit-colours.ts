/**
 * The kit's colours as a browser reports them (`getComputedStyle`), for a spec
 * that checks one in light and in dark mode.
 *
 * Import by this deep path: `tests/support/helpers` has no barrel.
 */

/** The app's main text colour, `--kit-ink` in src/index.css. */
export const KIT_INK = {
  light: 'rgb(31, 36, 48)', // #1f2430
  dark: 'rgb(243, 244, 246)', // #f3f4f6
} as const;
