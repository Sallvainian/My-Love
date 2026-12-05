/**
 * NoteEditMenu (epic 18, story 1): where the panel goes. Just above the held
 * bubble at its right edge when there is room; below it when there is no room
 * above; and always kept inside the box that clears the safe areas and the
 * dock, at its bottom and at its sides.
 *
 * Its items: Copy, then Edit; Copy puts the note's exact words on the
 * clipboard and closes the menu.
 *
 * The page has no layout here, so the three boxes the menu reads (the clear
 * box, the panel and the held bubble) are given by hand. The clipboard is a
 * stand-in set on `navigator` for each test (user-event would put its own in
 * place, so taps are fired with `fireEvent`).
 */
import { fireEvent, render, screen } from '@testing-library/react';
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
