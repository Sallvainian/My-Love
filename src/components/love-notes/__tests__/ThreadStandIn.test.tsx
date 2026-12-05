/**
 * ThreadStandIn — no scroll bar inside the iOS shell (bug 9), and the rows it
 * draws at a tapped note (DW-618).
 *
 * The shell marks `<html>` with `data-native`, and `index.css` hides every scroll
 * bar under it; that rule cannot reach into the stand-in's closed shadow root,
 * so the stand-in's scroller hides its own bar there. On the website it keeps
 * its bar, as Virtuoso's list does. The test keeps each closed shadow root the
 * stand-in attaches, as the first-frame recorder does in a browser, and gives
 * jsdom's style sheets the `replaceSync` they lack.
 *
 * At a tapped note (a Back at another width than the tap's) the stand-in draws
 * the tapped row first in its bottom block, which never shrinks, with the rows
 * before it in the block above, so the tapped row is at the top of the view
 * whenever the rows from it fill the view. Where those rows sit on screen is
 * measured in a browser: `tests/e2e/notes/love-notes-back-after-resize.spec.ts`.
 */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { ThreadStandIn, type StandInPlace } from '../ThreadStandIn';

const notesUpTo = (count: number): LoveNote[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `note-${i}`,
    from_user_id: 'me',
    to_user_id: 'partner',
    content: `note ${i}`,
    created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
  }));

const notes = notesUpTo(3);

/** A kept place a little above the newest note. */
const PLACE: StandInPlace = {
  snapshot: { ranges: [{ startIndex: 0, endIndex: 2, size: 80 }], scrollTop: 40 },
};

const NO_BAR = ['[scrollbar-width:none]', '[&::-webkit-scrollbar]:hidden'];

let shadowRoots: ShadowRoot[] = [];
const attachShadow = Element.prototype.attachShadow;

beforeEach(() => {
  shadowRoots = [];
  vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (
    this: Element,
    init: ShadowRootInit
  ) {
    const root = attachShadow.call(this, init);
    shadowRoots.push(root);
    return root;
  });
  // jsdom's sheets cannot be filled from text; the page's styles are not under test
  Object.defineProperty(CSSStyleSheet.prototype, 'replaceSync', {
    configurable: true,
    value: () => {},
  });
});

afterEach(() => {
  document.documentElement.removeAttribute('data-native');
  delete (CSSStyleSheet.prototype as { replaceSync?: unknown }).replaceSync;
  vi.restoreAllMocks();
});

/** The stand-in's scroller, inside its shadow root. */
function standInScroller(place: StandInPlace | null): HTMLElement {
  render(
    <ThreadStandIn
      notes={notes}
      place={place}
      header={<div />}
      headerHeight={120}
      footerHeight={20}
      renderRow={(note) => <div key={note.id}>{note.content}</div>}
    />
  );
  expect(shadowRoots, 'premise: the stand-in attached its shadow root').toHaveLength(1);
  const scroller = shadowRoots[0].querySelector<HTMLElement>('.overflow-y-auto');
  expect(scroller, 'premise: the rows are drawn in a scroller').not.toBeNull();
  expect(scroller).toHaveTextContent('note 2');
  return scroller!;
}

describe('ThreadStandIn scroll bar', () => {
  it.each([
    ['at the newest note', null],
    ['at a kept place', PLACE],
  ] as const)('draws none inside the iOS shell (%s)', (_where, place) => {
    document.documentElement.setAttribute('data-native', '');

    const scroller = standInScroller(place);

    for (const name of NO_BAR) expect(scroller.classList).toContain(name);
  });

  it.each([
    ['at the newest note', null],
    ['at a kept place', PLACE],
  ] as const)('keeps its bar on the website (%s)', (_where, place) => {
    const scroller = standInScroller(place);

    for (const name of NO_BAR) expect(scroller.classList).not.toContain(name);
  });
});

describe('ThreadStandIn at a tapped note', () => {
  /** The stand-in's two blocks at the tapped note `noteId` of `thread`, and the rows in each. */
  function blocksAt(thread: LoveNote[], noteId: string) {
    render(
      <ThreadStandIn
        notes={thread}
        place={{ noteId }}
        header={<div data-row="">header</div>}
        headerHeight={120}
        footerHeight={20}
        renderRow={(note) => (
          <div key={note.id} data-row="">
            {note.content}
          </div>
        )}
      />
    );
    expect(shadowRoots, 'premise: the stand-in attached its shadow root').toHaveLength(1);
    const from = shadowRoots[0].querySelector<HTMLElement>('[data-stand-in-from-note]');
    expect(from, 'premise: the stand-in draws at the tapped note').not.toBeNull();
    const above = from!.previousElementSibling as HTMLElement;
    const texts = (block: Element) =>
      Array.from(block.querySelectorAll('[data-row]'), (el) => el.textContent);
    return { from: texts(from!), above: texts(above), fromBlock: from!, aboveBlock: above };
  }

  it('draws the tapped row first in its bottom block, the rows before it above', () => {
    const { from, above, fromBlock, aboveBlock } = blocksAt(notesUpTo(60), 'note-30');

    expect(from[0]).toBe('note 30');
    expect(from).toHaveLength(30);
    expect(above.at(-1)).toBe('note 29');
    expect(above).not.toContain('note 30');
    // The rows from the tapped one never shrink; the block above shrinks from its top
    expect(fromBlock.classList).toContain('shrink-0');
    expect(aboveBlock.classList).toContain('min-h-0');
    expect(aboveBlock.classList).toContain('justify-end');
  });

  it('puts the header above the rows when the block above starts at the first note', () => {
    const { from, above } = blocksAt(notesUpTo(10), 'note-4');

    expect(above).toEqual(['header', 'note 0', 'note 1', 'note 2', 'note 3']);
    expect(from[0]).toBe('note 4');
  });

  it('leads the bottom block with the header at the first note, as Virtuoso opens there at the top', () => {
    const { from, above } = blocksAt(notesUpTo(10), 'note-0');

    expect(above).toEqual([]);
    expect(from.slice(0, 2)).toEqual(['header', 'note 0']);
  });
});
