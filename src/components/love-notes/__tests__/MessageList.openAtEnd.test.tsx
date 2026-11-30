/**
 * MessageList — the thread opens at the very bottom, and stays there.
 *
 * It used to open one scrollToRow a frame after mount against row heights
 * that were guesses, and stopped a note or two short of the end. Virtuoso
 * measures its rows itself, so the thread now asks it for three things and
 * moves no other way: open at the newest note (`initialTopMostItemIndex`),
 * follow a thread that is at the bottom (`followOutput`), and keep the bottom
 * when the newest note grows (`totalListHeightChanged` calls
 * `autoscrollToBottom`).
 *
 * react-virtuoso's `Virtuoso` is stood in for by the kit's, which records those
 * props and the handle's calls. That Virtuoso then moves the list is its own
 * business, and is checked in a browser: `tests/e2e/notes/love-notes-row-heights.spec.ts`
 * and `love-notes-place-keeping.spec.ts`.
 */
import { act, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import {
  followOutputAt,
  reportAtBottom,
  reportRange,
  resetVirtuoso,
  virtuoso,
} from './virtuosoKit';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('react-virtuoso', async () => (await import('./virtuosoKit')).virtuosoMock);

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
  resetVirtuoso();
});

describe('MessageList opening at the newest note', () => {
  it('opens at the last note, its bottom edge in view', async () => {
    await open();

    expect(virtuoso.props?.initialTopMostItemIndex).toEqual({ index: 'LAST', align: 'end' });
  });

  it('does not scroll to the end again after mount', async () => {
    const frames = vi.spyOn(globalThis, 'requestAnimationFrame');
    await open();
    frames.mock.calls.forEach(([frame]) => act(() => frame(performance.now())));
    frames.mockRestore();

    expect(virtuoso.scrollToIndex).not.toHaveBeenCalled();
    expect(virtuoso.autoscrollToBottom).not.toHaveBeenCalled();
  });

  it('keeps a reader at the end there when the list loses height or a note arrives', async () => {
    await open();

    // The keyboard opening, the partner row's "Connected" line, a note
    // arriving: Virtuoso asks followOutput and follows when the answer is a
    // scroll behaviour
    expect(followOutputAt(true)).toBe('auto');
  });

  it('leaves a reader who has scrolled up where they are', async () => {
    await open();

    expect(followOutputAt(false)).toBe(false);
  });

  it('leaves the space under the newest note that puts its bubble 40px above the field', async () => {
    await open();

    const footer = screen.getByTestId('virtuoso-stand-in').lastElementChild as HTMLElement;
    expect(footer.style.height).toBe(`${THREAD_END_INSET}px`);
    expect(THREAD_END_INSET).toBe(20);
  });

  it('keeps one header height, so the last page turning the spinner into the beginning moves no note', async () => {
    const { rerender } = render(<MessageList {...props} notes={notes} hasMore isLoading />);
    await act(async () => {});
    const headerHeight = () =>
      (screen.getByTestId('virtuoso-stand-in').firstElementChild as HTMLElement).style.height;
    const loading = headerHeight();
    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();

    rerender(<MessageList {...props} notes={notes} hasMore={false} isLoading={false} />);
    await act(async () => {});

    expect(screen.getByTestId('beginning-of-conversation')).toBeInTheDocument();
    expect(headerHeight()).toBe(loading);
    expect(loading).not.toBe('');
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

    it('asks Virtuoso to keep the bottom when the list grows, scrolling no other way', async () => {
      const { rerender } = render(<MessageList {...hasMoreProps} notes={[...notes, reply]} />);
      await act(async () => {});
      reportAtBottom(true);

      rerender(<MessageList {...hasMoreProps} notes={[...notes, { ...reply, replyDay }]} />);
      await act(async () => {});
      // The box grows the newest note, so the list is taller
      act(() => virtuoso.props?.totalListHeightChanged?.(6600));

      expect(virtuoso.autoscrollToBottom).toHaveBeenCalledTimes(1);
      expect(virtuoso.scrollToIndex).not.toHaveBeenCalled();
    });

    it('moves a reader who has scrolled up nowhere itself, and shows no New message button', async () => {
      const { rerender } = render(<MessageList {...hasMoreProps} notes={[...notes, reply]} />);
      await act(async () => {});
      reportAtBottom(true);
      reportAtBottom(false);
      reportRange(10);

      rerender(<MessageList {...hasMoreProps} notes={[...notes, { ...reply, replyDay }]} />);
      await act(async () => {});

      // Whether a box filling in moves the reader is Virtuoso's, and is checked
      // in a browser (love-notes-place-keeping.spec.ts); this list asks for no scroll
      expect(virtuoso.scrollToIndex).not.toHaveBeenCalled();
      expect(screen.queryByTestId('new-message-indicator')).toBeNull();
    });
  });
});
