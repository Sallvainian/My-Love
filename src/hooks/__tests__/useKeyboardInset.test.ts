/**
 * useKeyboardInset: publishes how far up the on-screen keyboard reaches as
 * `--keyboard-inset` on <html>, for the Love Notes screen's bottom pad, and
 * keeps the page at its top while the keyboard is up. happy-dom has no
 * visualViewport and lays nothing out, so both are stubbed.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEYBOARD_INSET_PROPERTY, useKeyboardInset } from '../useKeyboardInset';

/** The layout viewport's height: what the screen's `fixed inset-0` shell fills. */
const LAYOUT_HEIGHT = 669;

class StubViewport extends EventTarget {
  height = LAYOUT_HEIGHT;
  offsetTop = 0;
  scale = 1;
}

let viewport: StubViewport;
let scrollY = 0;
let scrollTo: ReturnType<typeof vi.fn>;

const inset = () => document.documentElement.style.getPropertyValue(KEYBOARD_INSET_PROPERTY);

function keyboard(height: number) {
  viewport.height = LAYOUT_HEIGHT - height;
  act(() => {
    viewport.dispatchEvent(new Event('resize'));
  });
}

beforeEach(() => {
  viewport = new StubViewport();
  // vi.unstubAllGlobals removes it again.
  vi.stubGlobal('visualViewport', viewport);
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(LAYOUT_HEIGHT);
  scrollY = 0;
  vi.spyOn(window, 'scrollY', 'get').mockImplementation(() => scrollY);
  scrollTo = vi.fn(() => {
    scrollY = 0;
  });
  vi.stubGlobal('scrollTo', scrollTo);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.documentElement.style.removeProperty(KEYBOARD_INSET_PROPERTY);
});

describe('useKeyboardInset', () => {
  it('publishes 0px while no keyboard is up', () => {
    renderHook(() => useKeyboardInset());

    expect(inset()).toBe('0px');
  });

  it('publishes the height the keyboard covers when it opens', () => {
    renderHook(() => useKeyboardInset());

    // The Duo unfolded in landscape, split keyboard: the visual viewport
    // shrinks to 337 of 669 and nothing else moves.
    keyboard(332);

    expect(inset()).toBe('332px');
  });

  it('follows the keyboard as it changes height and closes', () => {
    renderHook(() => useKeyboardInset());
    keyboard(332);

    keyboard(380);
    expect(inset()).toBe('380px');

    keyboard(0);
    expect(inset()).toBe('0px');
  });

  it('scrolls the page back to its top when iOS scrolls it to show the field', () => {
    renderHook(() => useKeyboardInset());

    // A full keyboard: WebKit scrolls the whole page up by the keyboard's
    // height, taking the header off the top of the screen.
    scrollY = 332;
    viewport.height = LAYOUT_HEIGHT - 332;
    act(() => {
      window.dispatchEvent(new Event('scroll'));
    });

    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(inset()).toBe('332px');
  });

  it('leaves a pinch zoom where the reader put it, and pads nothing for it', () => {
    renderHook(() => useKeyboardInset());

    viewport.scale = 2;
    viewport.height = LAYOUT_HEIGHT / 2;
    viewport.offsetTop = 0;
    scrollY = 120;
    act(() => {
      viewport.dispatchEvent(new Event('scroll'));
    });

    expect(scrollTo).not.toHaveBeenCalled();
    expect(inset()).toBe('0px');
  });

  it('removes the property and stops listening on unmount', () => {
    const { unmount } = renderHook(() => useKeyboardInset());
    keyboard(332);

    unmount();

    expect(inset()).toBe('');
    keyboard(300);
    expect(inset()).toBe('');
  });

  it('publishes nothing without a visual viewport', () => {
    vi.stubGlobal('visualViewport', undefined);

    renderHook(() => useKeyboardInset());

    expect(inset()).toBe('');
  });
});
