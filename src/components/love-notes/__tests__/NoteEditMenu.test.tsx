/**
 * NoteEditMenu (epic 18, story 1): where the panel goes. Just above the held
 * bubble at its right edge when there is room; below it when there is no room
 * above; and always kept inside the box that clears the safe areas and the
 * dock, at its bottom and at its sides.
 *
 * Its items: Copy, then Edit; Copy puts the note's exact words on the
 * clipboard and closes the menu.
 *
 * DW-725: given the held bubble, the panel follows it while it is open: a
 * scroll anywhere on the page, a window resize or a change of the clear box
 * (the Duo folding) places it again from the bubble's box and the clear box as
 * they are then, and the menu closes once the bubble is off screen (its row
 * unmounted, or scrolled out of the thread's view).
 *
 * The page has no layout here, so the three boxes the menu reads (the clear
 * box, the panel and the held bubble) are given by hand. The clipboard is a
 * stand-in set on `navigator` for each test (user-event would put its own in
 * place, so taps are fired with `fireEvent`).
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NoteEditMenu } from '../NoteEditMenu';

/** The clear box: the screen less the safe areas and the dock. */
const BOX = new DOMRect(20, 47, 350, 713); // left 20, top 47, right 370, bottom 760
/** The panel's size. */
const PANEL = { width: 144, height: 52 };
/** The menu's space between bubble and panel. */
const GAP = 8;
/** The held note's words. */
const WORDS = 'See you at 7 ❤️\n  Bring the umbrella ';

/** A bubble from `top` to `bottom`, ending at `right`. */
const bubble = (top: number, bottom: number, right = 350) =>
  new DOMRect(right - 200, top, 200, bottom - top);

/** The panel's place inside the clear box, as its style gives it. */
function panelPlace() {
  const panel = screen.getByTestId('note-edit-menu');
  return { left: parseFloat(panel.style.left), top: parseFloat(panel.style.top) };
}

describe('NoteEditMenu placement', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      const id = this.dataset.testid;
      if (id === 'note-edit-menu-box') return BOX;
      if (id === 'note-edit-menu') return new DOMRect(0, 0, PANEL.width, PANEL.height);
      return new DOMRect();
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sits just above the bubble, at its right edge, when there is room', () => {
    render(
      <NoteEditMenu rect={bubble(400, 440)} words={WORDS} onEdit={vi.fn()} onClose={vi.fn()} />
    );

    expect(panelPlace()).toEqual({
      left: 350 - PANEL.width - BOX.left,
      top: 400 - GAP - PANEL.height - BOX.top,
    });
  });

  it('goes below the bubble when there is no room above it', () => {
    render(
      <NoteEditMenu rect={bubble(60, 100)} words={WORDS} onEdit={vi.fn()} onClose={vi.fn()} />
    );

    expect(panelPlace().top).toBe(100 + GAP - BOX.top);
  });

  it('stays inside the box at its bottom when there is room neither above nor below', () => {
    render(
      <NoteEditMenu rect={bubble(60, 740)} words={WORDS} onEdit={vi.fn()} onClose={vi.fn()} />
    );

    expect(panelPlace().top).toBe(BOX.bottom - PANEL.height - BOX.top);
  });

  it("stays inside the box's side when the bubble's edge is past it", () => {
    render(
      <NoteEditMenu rect={bubble(400, 440, 390)} words={WORDS} onEdit={vi.fn()} onClose={vi.fn()} />
    );

    expect(panelPlace().left).toBe(BOX.right - PANEL.width - BOX.left);
  });
});

describe('NoteEditMenu following its bubble (DW-725)', () => {
  /** The boxes the page has now: the clear box, the held bubble and the thread's scroller. */
  let boxes: { clear: DOMRect; held: DOMRect; thread: DOMRect };
  let scroller: HTMLDivElement;
  let held: HTMLDivElement;

  beforeEach(() => {
    boxes = { clear: BOX, held: bubble(400, 440), thread: new DOMRect(20, 120, 350, 560) };
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement
    ) {
      const id = this.dataset.testid;
      if (id === 'note-edit-menu-box') return boxes.clear;
      if (id === 'note-edit-menu') return new DOMRect(0, 0, PANEL.width, PANEL.height);
      if (id === 'held-bubble') return boxes.held;
      if (id === 'thread-scroller') return boxes.thread;
      return new DOMRect();
    });
    // The thread: a scroller holding the held bubble
    scroller = document.createElement('div');
    scroller.dataset.testid = 'thread-scroller';
    scroller.style.overflowY = 'auto';
    held = document.createElement('div');
    held.dataset.testid = 'held-bubble';
    scroller.appendChild(held);
    document.body.appendChild(scroller);
  });

  afterEach(() => {
    scroller.remove();
    vi.restoreAllMocks();
  });

  function renderFollowing(onClose = vi.fn()) {
    render(
      <NoteEditMenu
        rect={boxes.held}
        anchor={held}
        words={WORDS}
        onEdit={vi.fn()}
        onClose={onClose}
      />
    );
    return onClose;
  }

  it('moves with its bubble when the thread scrolls', () => {
    const onClose = renderFollowing();
    expect(panelPlace().top).toBe(400 - GAP - PANEL.height - BOX.top);

    // WHEN: a note arrives and the thread scrolls, carrying the bubble up 100px
    boxes.held = bubble(300, 340);
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });

    // THEN: the panel sits just above the bubble where it is now
    expect(panelPlace()).toEqual({
      left: 350 - PANEL.width - BOX.left,
      top: 300 - GAP - PANEL.height - BOX.top,
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  it('is placed again inside the clear box as it is after a resize', () => {
    renderFollowing();

    // WHEN: the window narrows (the Duo folds): the clear box ends at 300 and
    // the bubble, at the row's right, ends at 290
    boxes.clear = new DOMRect(20, 47, 280, 713);
    boxes.held = bubble(400, 440, 290);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    // THEN: the panel ends at the bubble's edge, inside the narrower box
    expect(panelPlace()).toEqual({
      left: 290 - PANEL.width - BOX.left,
      top: 400 - GAP - PANEL.height - BOX.top,
    });
  });

  it('is kept inside the clear box after a resize that leaves the bubble past it', () => {
    renderFollowing();

    // WHEN: the clear box narrows to end at 300 while the bubble still ends at 350
    boxes.clear = new DOMRect(20, 47, 280, 713);
    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    // THEN: the panel ends at the clear box's edge
    expect(panelPlace().left).toBe(300 - PANEL.width - BOX.left);
  });

  it('closes when its bubble is scrolled out of the thread', () => {
    const onClose = renderFollowing();

    // WHEN: the bubble is carried above the thread's top (120)
    boxes.held = bubble(60, 100);
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("closes when its bubble's row is gone", () => {
    const onClose = renderFollowing();

    // WHEN: the list unmounts the bubble's row and scrolls
    held.remove();
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops listening when it unmounts', () => {
    const added = vi.spyOn(document, 'addEventListener');
    const view = renderMenuWithAnchor();
    const placeAgain = added.mock.calls.find(([type]) => type === 'scroll')?.[1];
    expect(placeAgain, 'premise: the menu listens for scrolls').toBeInstanceOf(Function);
    const removedFromDocument = vi.spyOn(document, 'removeEventListener');
    const removedFromWindow = vi.spyOn(window, 'removeEventListener');

    view.unmount();

    expect(removedFromDocument).toHaveBeenCalledWith('scroll', placeAgain, { capture: true });
    expect(removedFromWindow).toHaveBeenCalledWith('resize', placeAgain);
  });

  function renderMenuWithAnchor() {
    return render(
      <NoteEditMenu
        rect={boxes.held}
        anchor={held}
        words={WORDS}
        onEdit={vi.fn()}
        onClose={vi.fn()}
      />
    );
  }
});

describe('NoteEditMenu items', () => {
  let writeText: ReturnType<typeof vi.fn<(text: string) => Promise<void>>>;

  beforeEach(() => {
    writeText = vi.fn<(text: string) => Promise<void>>(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('offers Copy, then Edit', () => {
    render(
      <NoteEditMenu rect={bubble(400, 440)} words={WORDS} onEdit={vi.fn()} onClose={vi.fn()} />
    );

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Copy',
      'Edit',
    ]);
  });

  it("Copy puts the note's exact words on the clipboard and closes the menu", () => {
    const onEdit = vi.fn();
    const onClose = vi.fn();
    render(
      <NoteEditMenu rect={bubble(400, 440)} words={WORDS} onEdit={onEdit} onClose={onClose} />
    );

    fireEvent.click(screen.getByRole('menuitem', { name: 'Copy' }));

    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText).toHaveBeenCalledWith(WORDS);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onEdit).not.toHaveBeenCalled();
  });
});
