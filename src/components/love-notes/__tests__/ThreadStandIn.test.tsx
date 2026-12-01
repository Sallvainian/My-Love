/**
 * ThreadStandIn — no scroll bar inside the iOS shell (bug 9).
 *
 * The shell marks `<html>` with `data-native`, and `index.css` hides every scroll
 * bar under it; that rule cannot reach into the stand-in's closed shadow root,
 * so the stand-in's scroller hides its own bar there. On the website it keeps
 * its bar, as Virtuoso's list does. The test keeps each closed shadow root the
 * stand-in attaches, as the first-frame recorder does in a browser, and gives
 * jsdom's style sheets the `replaceSync` they lack.
 */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StateSnapshot } from 'react-virtuoso';
import type { LoveNote } from '../../../types/models';
import { ThreadStandIn } from '../ThreadStandIn';

const notes: LoveNote[] = Array.from({ length: 3 }, (_, i) => ({
  id: `note-${i}`,
  from_user_id: 'me',
  to_user_id: 'partner',
  content: `note ${i}`,
  created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
}));

/** A kept place a little above the newest note. */
const PLACE: StateSnapshot = { ranges: [{ startIndex: 0, endIndex: 2, size: 80 }], scrollTop: 40 };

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
function standInScroller(place: StateSnapshot | null): HTMLElement {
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
