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

/** The page ground behind every screen, `--kit-page` in src/index.css. */
export const KIT_PAGE = {
  light: 'rgb(253, 244, 247)', // #fdf4f7
  dark: 'rgb(11, 14, 20)', // #0b0e14
} as const;

/** A card's ground, `--kit-card` in src/index.css. */
export const KIT_CARD = {
  light: 'rgb(255, 255, 255)', // #ffffff
  dark: 'rgb(20, 25, 37)', // #141925
} as const;

/** A card lying on a card, `--kit-card2` in src/index.css. */
export const KIT_CARD2 = {
  light: 'rgb(246, 238, 242)', // #f6eef2
  dark: 'rgb(28, 34, 48)', // #1c2230
} as const;

/** `--kit-fill` in src/index.css is the same pink in both themes. */
export const KIT_FILL = 'rgb(219, 39, 119)'; // #db2777
