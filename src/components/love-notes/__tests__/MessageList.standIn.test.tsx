/**
 * MessageList — the thread's stand-in while Virtuoso places its list (bug 9).
 *
 * Virtuoso keeps its list `visibility: hidden` while it moves to the opening
 * note, and hands that style to the list part. Over the hidden list the thread
 * draws the same rows (`ThreadStandIn`), and removes them when Virtuoso shows
 * its list. The kit's Virtuoso gives the list part the style a test sets
 * (`virtuoso.listStyle`). What the stand-in draws, and that the swap moves no
 * note, is measured in a browser: `tests/e2e/notes/love-notes-first-frame.spec.ts`.
 *
 * jsdom has no style sheet the stand-in's shadow root can adopt, so the real
 * stand-in draws no rows here. Its module is wrapped: the real stand-in, plus
 * every row its `renderRow` gives, drawn beside it; and `LoveNoteMessage` is a
 * stand-in that records its `drawOnly` and `animateEntrance` props, so the test
 * sees which rows are drawn only (no download or cache write) and which are
 * Virtuoso's own, and which rows play their entrance.
 */
import { act, render } from '@testing-library/react';
import type { ComponentProps, HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { KEPT_PLACE, resetVirtuoso, SNAPSHOT, stubThreadWidth, virtuoso } from './virtuosoKit';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
    // The New message button, which a restored list shows for a note that arrives
    button: ({
      children,
      initial: _initial,
      animate: _animate,
      exit: _exit,
      ...props
    }: HTMLAttributes<HTMLButtonElement> & {
      children?: ReactNode;
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
    }) => <button {...props}>{children}</button>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('react-virtuoso', async () => (await import('./virtuosoKit')).virtuosoMock);

vi.mock('../ThreadStandIn', async (importOriginal) => {
  const { ThreadStandIn } = await importOriginal<typeof import('../ThreadStandIn')>();
  return {
    ThreadStandIn: (props: ComponentProps<typeof ThreadStandIn>) => (
      <>
        <ThreadStandIn {...props} />
        <div data-testid="stand-in-rows" data-place={JSON.stringify(props.place)}>
          {props.notes.map((note, index) => props.renderRow(note, index))}
        </div>
      </>
    ),
  };
});

vi.mock('../LoveNoteMessage', () => ({
  LoveNoteMessage: ({
    message,
    drawOnly,
    animateEntrance,
  }: {
    message: LoveNote;
    drawOnly?: boolean;
    animateEntrance?: boolean;
  }) => (
    <div
      data-note={message.id}
      data-draw-only={String(drawOnly === true)}
      data-entrance={String(animateEntrance === true)}
    />
  ),
}));

import { MessageList } from '../MessageList';

const notes: LoveNote[] = Array.from({ length: 50 }, (_, i) => ({
  id: `note-${i}`,
  from_user_id: i % 2 ? 'me' : 'partner',
  to_user_id: i % 2 ? 'partner' : 'me',
  content: `note ${i}`,
  created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
}));

const props = { currentUserId: 'me', partnerName: 'Partner', userName: 'Me', isLoading: false };

function list(restored = false, thread: LoveNote[] = notes) {
  return (
    <MessageList {...props} notes={thread} hasMore restoreFrom={restored ? KEPT_PLACE : null} />
  );
}

/** A note from the partner, newer than every note of the thread. */
function arrivingNote(n: number): LoveNote {
  return {
    id: `arrived-${n}`,
    from_user_id: 'partner',
    to_user_id: 'me',
    content: `arrived ${n}`,
    created_at: new Date(Date.UTC(2026, 0, 2, 0, n)).toISOString(),
  };
}

/** The ids of the rows under `root`, with whether each plays its entrance. */
const entrancesOf = (root: Element) =>
  Array.from(root.querySelectorAll('[data-note]'), (row) => [
    row.getAttribute('data-note'),
    row.getAttribute('data-entrance'),
  ]);

const standIn = (container: HTMLElement) => container.querySelector('[data-thread-stand-in]');

beforeEach(() => {
  resetVirtuoso();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('MessageList stand-in while Virtuoso places its list', () => {
  it.each([false, true])(
    'is drawn while the list is hidden and removed once it shows (restored: %s)',
    async (restored) => {
      virtuoso.listStyle = { visibility: 'hidden' };
      const { container, rerender } = render(list(restored));
      await act(async () => {});
      expect(standIn(container)).not.toBeNull();
      expect(standIn(container)).toHaveAttribute('aria-hidden', 'true');

      // Virtuoso has placed the list and shows it
      virtuoso.listStyle = { boxSizing: 'border-box' };
      rerender(list(restored));
      await act(async () => {});
      expect(standIn(container)).toBeNull();
    }
  );

  it.each([false, true])(
    "draws the stand-in's rows draw-only and Virtuoso's rows not (restored: %s)",
    async (restored) => {
      virtuoso.listStyle = { visibility: 'hidden' };
      const { container, getByTestId } = render(list(restored));
      await act(async () => {});

      const drawOnlyOf = (root: Element) =>
        Array.from(root.querySelectorAll('[data-note]'), (row) =>
          row.getAttribute('data-draw-only')
        );
      const standInRows = drawOnlyOf(getByTestId('stand-in-rows'));
      expect(standInRows).toHaveLength(notes.length);
      expect(new Set(standInRows)).toEqual(new Set(['true']));
      const listRows = drawOnlyOf(container.querySelector('[data-testid="virtuoso-stand-in"]')!);
      expect(listRows).toHaveLength(notes.length);
      expect(new Set(listRows)).toEqual(new Set(['false']));
    }
  );

  it('leaves an empty thread loading to its own spinner, with no list or stand-in', async () => {
    // Nothing saved on the device yet (a first sign-in): the spinner shows until the server answers
    virtuoso.listStyle = { visibility: 'hidden' };
    const { container } = render(<MessageList {...props} isLoading notes={[]} />);
    await act(async () => {});

    expect(container.querySelector('.animate-spin')).not.toBeNull();
    expect(container.querySelector('[data-testid="virtualized-list"]')).toBeNull();
    expect(standIn(container)).toBeNull();
  });

  it('stays over a shown list until Virtuoso has put rows in it', async () => {
    // On a slow device Virtuoso shows its list a render before the rows for the
    // place it moved to, and that frame was painted with no note (CI burn-in)
    virtuoso.listStyle = { visibility: 'hidden' };
    const { container, rerender } = render(list());
    await act(async () => {});
    expect(standIn(container)).not.toBeNull();

    virtuoso.listStyle = { boxSizing: 'border-box' };
    virtuoso.visibleItems = () => [];
    rerender(list());
    await act(async () => {});
    expect(standIn(container)).not.toBeNull();

    virtuoso.visibleItems = null;
    rerender(list());
    await act(async () => {});
    expect(standIn(container)).toBeNull();
  });

  it.each([false, true])(
    'leaves a note that arrives while the list is hidden out of the stand-in: it shows in the list, playing its entrance (restored: %s)',
    async (restored) => {
      virtuoso.listStyle = { visibility: 'hidden' };
      const { container, getByTestId, rerender } = render(list(restored));
      await act(async () => {});
      expect(entrancesOf(getByTestId('stand-in-rows'))).toHaveLength(notes.length);

      // The opening's refresh answers with a new note while Virtuoso still places the list
      const arrived = arrivingNote(1);
      rerender(list(restored, [...notes, arrived]));
      await act(async () => {});

      // The stand-in is still up, with the notes the thread opened with and no entrance
      expect(standIn(container)).not.toBeNull();
      expect(entrancesOf(getByTestId('stand-in-rows'))).toEqual(
        notes.map((note) => [note.id, 'false'])
      );
      // Virtuoso's own row for the note plays its entrance, and no other row does
      expect(entrancesOf(container.querySelector('[data-testid="virtuoso-stand-in"]')!)).toEqual([
        ...notes.map((note) => [note.id, 'false']),
        [arrived.id, 'true'],
      ]);
    }
  );

  it.each([
    ['its spinner, the first read still out with nothing saved', true],
    ['its empty state, no note sent yet', false],
  ])(
    'draws the first notes of a thread that was empty at once, in the stand-in and in the list under it (from %s)',
    async (_start, isLoading) => {
      virtuoso.listStyle = { visibility: 'hidden' };
      const { container, getByTestId, rerender } = render(
        <MessageList {...props} isLoading={isLoading} notes={[]} />
      );
      await act(async () => {});
      expect(container.querySelector('[data-testid="virtualized-list"]')).toBeNull();

      // The thread's first notes arrive, and Virtuoso starts placing its list
      const first = notes.slice(0, 3);
      rerender(list(false, first));
      await act(async () => {});

      // The stand-in draws them, and the rows under it play no entrance: a row
      // fading there was less visible than the stand-in's when the list took over
      expect(standIn(container)).not.toBeNull();
      expect(entrancesOf(getByTestId('stand-in-rows'))).toEqual(
        first.map((note) => [note.id, 'false'])
      );
      expect(entrancesOf(container.querySelector('[data-testid="virtuoso-stand-in"]')!)).toEqual(
        first.map((note) => [note.id, 'false'])
      );
    }
  );

  it('still draws a thread that is new as a whole, so the stand-in is never empty', async () => {
    virtuoso.listStyle = { visibility: 'hidden' };
    const { getByTestId, rerender } = render(list());
    await act(async () => {});

    // The refresh replaces the thread: no note of it was there before
    const replaced = Array.from({ length: 5 }, (_, n) => arrivingNote(n));
    rerender(list(false, replaced));
    await act(async () => {});

    expect(entrancesOf(getByTestId('stand-in-rows'))).toEqual(
      replaced.map((note) => [note.id, 'false'])
    );
  });

  it('is not drawn over a list Virtuoso shows', async () => {
    const { container } = render(list());
    await act(async () => {});

    expect(standIn(container)).toBeNull();
  });
});

describe('MessageList stand-in on a Back', () => {
  /** The place the stand-in is drawn at, as the list handed it over. */
  const placeOf = (getByTestId: (id: string) => HTMLElement) =>
    JSON.parse(getByTestId('stand-in-rows').getAttribute('data-place') ?? 'null');

  it("at another width than the tap's, draws at the tapped note, where Virtuoso opens", async () => {
    stubThreadWidth(878);
    virtuoso.listStyle = { visibility: 'hidden' };
    const kept = { snapshot: SNAPSHOT, noteId: 'note-30', width: 476 };
    const { getByTestId } = render(
      <MessageList {...props} notes={notes} hasMore restoreFrom={kept} />
    );
    await act(async () => {});

    expect(placeOf(getByTestId)).toEqual({ noteId: 'note-30', index: 30 });
    expect(virtuoso.props?.initialTopMostItemIndex).toEqual({ index: 30, align: 'start' });
  });

  it("at the tap's width, draws from the snapshot Virtuoso restores", async () => {
    stubThreadWidth(476);
    virtuoso.listStyle = { visibility: 'hidden' };
    const kept = { snapshot: SNAPSHOT, noteId: 'note-30', width: 476 };
    const { getByTestId } = render(
      <MessageList {...props} notes={notes} hasMore restoreFrom={kept} />
    );
    await act(async () => {});

    expect(placeOf(getByTestId)).toEqual({ snapshot: SNAPSHOT });
    expect(virtuoso.props?.restoreStateFrom).toBe(SNAPSHOT);
  });
});
