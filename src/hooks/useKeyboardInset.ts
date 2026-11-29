import { useLayoutEffect } from 'react';

/** The `<html>` custom property App's Love Notes `<main>` reads for its bottom pad. */
export const KEYBOARD_INSET_PROPERTY = '--keyboard-inset';

/**
 * Keeps the Love Notes screen above the on-screen keyboard, as iOS Messages
 * does: publishes how far up from the bottom of the screen the keyboard
 * reaches, as `--keyboard-inset` (px) on `<html>`, which App's Love Notes
 * `<main>` pads by whenever it is more than the dock's `--dock-top`, so the
 * composer, its reply bar and the end of the thread sit just above the keyboard.
 *
 * The screen is pinned to the layout viewport (`fixed inset-0` in App.tsx),
 * and iOS never shrinks that for the keyboard: only the visual viewport
 * shrinks, so without this the keyboard covers the composer. A split keyboard
 * (the Duo unfolded) leaves everything where it was; a full one makes WebKit
 * scroll the whole page up by the keyboard's height to show the field, taking
 * the header and the partner row off the top. This page never scrolls
 * otherwise, so the hook puts it back at the top; the pad then brings the
 * composer up instead. Not while pinch-zoomed, where scrolling is the reader's.
 *
 * It follows the visual viewport as the keyboard opens, closes or changes
 * height, and is removed when the composer unmounts, which hands `<main>`
 * back to `--dock-top`.
 */
export function useKeyboardInset(): void {
  useLayoutEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;

    const publish = () => {
      const zoomed = viewport.scale > 1.01;
      if (!zoomed && (window.scrollX !== 0 || window.scrollY !== 0)) window.scrollTo(0, 0);
      // The layout viewport's height (what `fixed inset-0` fills) less the
      // part of it still on screen above the keyboard. A pinch zoom shrinks
      // the visual viewport by its scale, not by a keyboard.
      const covered = root.clientHeight - viewport.offsetTop - viewport.height * viewport.scale;
      root.style.setProperty(KEYBOARD_INSET_PROPERTY, `${Math.max(0, Math.round(covered))}px`);
    };
    publish();

    viewport.addEventListener('resize', publish);
    viewport.addEventListener('scroll', publish);
    window.addEventListener('scroll', publish);

    return () => {
      viewport.removeEventListener('resize', publish);
      viewport.removeEventListener('scroll', publish);
      window.removeEventListener('scroll', publish);
      root.style.removeProperty(KEYBOARD_INSET_PROPERTY);
    };
  }, []);
}
