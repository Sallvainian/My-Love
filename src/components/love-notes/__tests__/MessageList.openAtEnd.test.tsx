/**
 * MessageList — the thread opens at the very bottom, and stays there.
 *
 * It used to open one scrollToRow a frame after mount against row heights
 * that were guesses, and stopped a note or two short of the end. TanStack
 * Virtual measures its rows itself, so the thread asks it for these things and
 * moves no other way: open at the newest note (`scrollToEnd` as the list
 * appears), follow a note appended to a thread at its end (`followOnAppend`),
 * keep the end when a row there grows (`anchorTo: 'end'`), and stay at the end
 * when the list's own height changes there (`scrollToEnd` from its
 * ResizeObserver).
 *
 * `useVirtualizer` is stood in for by the kit's, which records those options
 * and the instance's calls. That the library then moves the list is its own
 * business, and is checked in a browser: `tests/e2e/notes/love-notes-row-heights.spec.ts`
 * and `love-notes-place-keeping.spec.ts`.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import {
  followOnAppendNow,
  reportAtEnd,
  reportRange,
  resetThread,
  resizeThread,
  stubResizeObserver,
  thread,
} from './threadListKit';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock);

import { MessageList, THREAD_END_INSET } from '../MessageList';

const notes: LoveNote[] = Array.from({ length: 50 }, (_, i) => ({
  id: `note-${i}`,
  from_user_id: i % 2 ? 'me' : 'partner',
  to_user_id: i % 2 ? 'partner' : 'me',
  content: `note ${i}`,
  created_at: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
}));

const props = { currentUserId: 'me', partnerName: 'Partner', userName: 'Me', isLoading: false };

async function open() {
  const rendered = render(<MessageList {...props} notes={notes} hasMore />);
  await act(async () => {});
  return rendered;
}

beforeEach(() => {
  resetThread();
  stubResizeObserver();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('MessageList opening at the newest note', () => {
  it('opens at the last note, its bottom edge in view', async () => {
    await open();

    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
  });

  it('does not scroll to the end again after mount', async () => {
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame');
    await open();
    frames.mock.calls.forEach(([frame]) => act(() => frame(performance.now())));
    frames.mockRestore();

    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
  });

  it('keeps a reader at the end there when the list loses height or a note arrives', async () => {
    await open();
    reportAtEnd(true);
    thread.instance.scrollToEnd.mockClear();

    // A note arriving: the library follows a list at its end when asked
    expect(followOnAppendNow()).toBe(true);
    // The keyboard opening, the partner row's "Connected" line: the list's
    // height changes, and the list goes back to its end
    resizeThread();
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('follows a note put ahead of my unsent last note while at the end', async () => {
    const unsent = {
      ...notes[49],
      id: 'temp-1',
      tempId: 'temp-1',
      from_user_id: 'me',
      to_user_id: 'partner',
      content: 'my unsent note',
      sending: true,
    } as LoveNote;
    const { rerender } = render(
      <MessageList {...props} notes={[...notes.slice(0, 49), unsent]} hasMore />
    );
    await act(async () => {});
    reportAtEnd(true);
    thread.instance.scrollToEnd.mockClear();

    // The partner's note lands ahead of mine: the last note stays the same, so
    // the library's `followOnAppend` does not follow it
    const arrived = { ...notes[48], id: 'partner-new', content: 'just arrived' } as LoveNote;
    rerender(<MessageList {...props} notes={[...notes.slice(0, 49), arrived, unsent]} hasMore />);
    await act(async () => {});

    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('follows a note that arrives in the same change as a note leaving, at the end', async () => {
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore />);
    await act(async () => {});
    reportAtEnd(true);
    thread.instance.scrollToEnd.mockClear();

    // A refresh drops a removed note and brings a new last one: the count stays
    // the same, so the library's `followOnAppend` does not follow it
    const arrived = { ...notes[49], id: 'partner-new', content: 'just arrived' } as LoveNote;
    const changed = [...notes.slice(0, 20), ...notes.slice(21), arrived];
    rerender(<MessageList {...props} notes={changed} hasMore />);
    await act(async () => {});

    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('leaves following a new last note to the library', async () => {
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore />);
    await act(async () => {});
    reportAtEnd(true);
    thread.instance.scrollToEnd.mockClear();

    const arrived = { ...notes[49], id: 'partner-new', content: 'just arrived' } as LoveNote;
    rerender(<MessageList {...props} notes={[...notes, arrived]} hasMore />);
    await act(async () => {});

    expect(followOnAppendNow()).toBe(true);
    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('reads the end again on each scroll event, so a note arriving next is followed', async () => {
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore />);
    await act(async () => {});
    reportAtEnd(false);

    // The last few pixels to the end: the library's `onChange` reports nothing,
    // the scroll event does
    thread.instance.atEnd = true;
    fireEvent.scroll(screen.getByTestId('thread-scroller'));

    const arrived = { ...notes[49], id: 'partner-new', content: 'just arrived' } as LoveNote;
    rerender(<MessageList {...props} notes={[...notes, arrived]} hasMore />);
    await act(async () => {});

    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('moves the list for a note above the view that changes height, the top straddled too', async () => {
    await open();
    const adjust = thread.instance.shouldAdjustScrollPositionOnItemSizeChange as (
      item: { start: number },
      delta: number,
      instance: { scrollOffset: number | null }
    ) => boolean;

    // The library's documented callback: a row that starts above the view
    expect(adjust({ start: 499 }, 147, { scrollOffset: 500 })).toBe(true);
    expect(adjust({ start: 500 }, 147, { scrollOffset: 500 })).toBe(false);
    expect(adjust({ start: 900 }, 147, { scrollOffset: 500 })).toBe(false);
    expect(adjust({ start: 0 }, 147, { scrollOffset: null })).toBe(false);
  });

  it("keys each row's size by the note's id, the same for the saved copy and the server's row", async () => {
    // The saved copy keeps no idempotency_key; the server's rows carry one
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore />);
    await act(async () => {});
    expect(notes.map((_, i) => thread.options?.getItemKey(i))).toEqual(notes.map((n) => n.id));

    const fromServer = notes.map(
      (note, i) => ({ ...note, idempotency_key: `key-${i}` }) as LoveNote
    );
    rerender(<MessageList {...props} notes={fromServer} hasMore />);
    await act(async () => {});

    expect(fromServer.map((_, i) => thread.options?.getItemKey(i))).toEqual(
      notes.map((n) => n.id)
    );
  });

  it('leaves a reader who has scrolled up where they are', async () => {
    await open();
    reportAtEnd(true);
    reportAtEnd(false);
    thread.instance.scrollToEnd.mockClear();

    resizeThread();

    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
    expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
  });

  it('leaves the space under the newest note that puts its bubble 40px above the field', async () => {
    await open();

    expect(thread.options?.paddingEnd).toBe(THREAD_END_INSET);
    expect(THREAD_END_INSET).toBe(20);
  });

  it('keeps one header height, so the last page turning the spinner into the beginning moves no note', async () => {
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore isLoading />);
    await act(async () => {});
    // The header box, drawn once above the rows
    const headerHeight = () =>
      (screen.getByRole('list').firstElementChild?.firstElementChild as HTMLElement).style.height;
    const loading = headerHeight();
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();

    rerender(<MessageList {...props} notes={notes} hasMore={false} isLoading={false} />);
    await act(async () => {});

    expect(screen.getByTestId('beginning-of-conversation')).toBeInTheDocument();
    expect(headerHeight()).toBe(loading);
    expect(loading).not.toBe('');
    // The rows start below it
    expect(loading).toBe(`${thread.options?.paddingStart}px`);
  });

  describe('a question box read after its note shows', () => {
    const hasMoreProps = { ...props, hasMore: true };
    const reply: LoveNote = { ...notes[49], id: 'reply', couple_day_id: 'day-1' };
    const replyDay = {
      day: '2026-11-05',
      question: { this: 'Beach day', that: 'Mountain day' },
      myChoice: 'this',
      partnerChoice: 'that',
    } as const;

    it('leaves keeping the end to the list, anchored at its end, when the box grows the newest note', async () => {
      const { rerender } = render(<MessageList {...hasMoreProps} notes={[...notes, reply]} />);
      await act(async () => {});
      reportAtEnd(true);

      rerender(<MessageList {...hasMoreProps} notes={[...notes, { ...reply, replyDay }]} />);
      await act(async () => {});

      // The box grows the newest note's row: the library keeps a list at its
      // end there, and the list scrolls no other way
      expect(thread.options?.anchorTo).toBe('end');
      expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
      expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
    });

    it('moves a reader who has scrolled up nowhere itself, and shows no New message button', async () => {
      const { rerender } = render(<MessageList {...hasMoreProps} notes={[...notes, reply]} />);
      await act(async () => {});
      reportAtEnd(true);
      reportAtEnd(false);
      reportRange(10);

      rerender(<MessageList {...hasMoreProps} notes={[...notes, { ...reply, replyDay }]} />);
      await act(async () => {});

      // Whether a box filling in moves the reader is the library's, and is
      // checked in a browser (love-notes-place-keeping.spec.ts); this list asks
      // for no scroll after the opening one
      expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
      expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
      expect(screen.queryByTestId('new-message-indicator')).toBeNull();
    });
  });
});
