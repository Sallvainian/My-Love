/**
 * MessageList — older pages load at the top, not the bottom (DW-221).
 *
 * Notes run oldest first, so an older page belongs above the first note. The
 * list used to ask for it at the bottom (on open, too), count each page that
 * arrived as a new message and scroll back down, and ask again — paging
 * through the whole history.
 *
 * The real component runs against the kit's stand-in for TanStack Virtual's
 * `useVirtualizer`: a scroll is an `onChange` report of the range, reaching the
 * end one of `isAtEnd()`. Keeping the reader's note where it was through an
 * older page is the library's job given `anchorTo: 'end'` and rows keyed by
 * note (`getItemKey`), so these tests check the list asks for that and keeps
 * each note's row; a browser checks the note does not move
 * (`tests/e2e/notes/love-notes-place-keeping.spec.ts`).
 */
import { act, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import {
  followOnAppendNow,
  reportAtEnd,
  reportRange,
  resetThread,
  thread,
} from './threadListKit';

vi.mock('motion/react', () => {
  const strip = ({
    initial: _initial,
    animate: _animate,
    exit: _exit,
    transition: _transition,
    ...props
  }: Record<string, unknown>) => props;
  return {
    motion: {
      div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
        <div {...strip(props)}>{children}</div>
      ),
      button: ({
        children,
        ...props
      }: HTMLAttributes<HTMLButtonElement> & { children?: ReactNode }) => (
        <button {...strip(props)}>{children}</button>
      ),
    },
    AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  };
});

vi.mock('../LoveNoteMessage', () => ({
  LoveNoteMessage: ({ message }: { message: LoveNote }) => (
    <p data-testid="note">{message.content}</p>
  ),
}));

vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock);

import { MessageList } from '../MessageList';

/** Notes `from`..`to` (inclusive), oldest first, as the store holds them. */
function notesBetween(from: number, to: number): LoveNote[] {
  const notes: LoveNote[] = [];
  for (let n = from; n <= to; n++) {
    notes.push({
      id: `note-${n}`,
      from_user_id: 'partner',
      to_user_id: 'me',
      content: `note ${n}`,
      created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, n)).toISOString(),
    });
  }
  return notes;
}

function list(
  notes: LoveNote[],
  onLoadMore: () => void,
  { isLoading = false, hasMore = true }: { isLoading?: boolean; hasMore?: boolean } = {}
) {
  return (
    <MessageList
      notes={notes}
      currentUserId="me"
      partnerName="Partner"
      userName="Me"
      isLoading={isLoading}
      hasMore={hasMore}
      onLoadMore={onLoadMore}
    />
  );
}

/** A note of mine that failed to send: no server row yet, keyed by its tempId. */
const unsent: LoveNote = {
  id: 'temp-1',
  tempId: 'temp-1',
  from_user_id: 'me',
  to_user_id: 'partner',
  content: 'unsent note',
  created_at: new Date(Date.UTC(2026, 0, 2)).toISOString(),
  error: true,
};

/** Lets the list's queued state updates land. */
async function settle() {
  await act(async () => {});
}

/** Opens 50 notes with more to load, scrolled to the newest note. */
async function openAtNewest(onLoadMore: () => void) {
  const rendered = render(list(notesBetween(51, 100), onLoadMore));
  await settle();
  reportRange(44);
  reportAtEnd(true);
  return rendered;
}

/** The reader scrolls so that the view starts `row` rows below the oldest note. */
function scrollTo(row: number) {
  reportRange(row);
}

beforeEach(() => {
  resetThread();
});

describe('MessageList older pages', () => {
  it('asks for nothing while the newest notes are on screen', async () => {
    const onLoadMore = vi.fn();
    render(list(notesBetween(51, 100), onLoadMore));
    await settle();
    reportRange(44);
    reportAtEnd(true);

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('asks for the older page once the top of the thread is on screen', async () => {
    const onLoadMore = vi.fn();
    await openAtNewest(onLoadMore);

    scrollTo(0);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('asks for the older page from within 10 rows of the top, not from 11', async () => {
    const onLoadMore = vi.fn();
    await openAtNewest(onLoadMore);

    scrollTo(11);
    expect(onLoadMore).not.toHaveBeenCalled();

    scrollTo(10);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('asks for nothing until the thread has opened at the newest note', async () => {
    const onLoadMore = vi.fn();
    render(list(notesBetween(51, 100), onLoadMore));
    await settle();

    // A report of the top before the list has reached its end.
    reportRange(0);
    expect(onLoadMore).not.toHaveBeenCalled();

    // The list opens at the newest note, and that lands.
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    scrollTo(44);
    reportAtEnd(true);
    expect(onLoadMore).not.toHaveBeenCalled();

    // Scrolled back up to the top.
    scrollTo(0);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('asks at once when a thread shorter than the screen is at its end and its top', async () => {
    const onLoadMore = vi.fn();
    render(list(notesBetween(51, 53), onLoadMore));
    await settle();

    // The range is reported before the end is, as the library may
    reportRange(0, 3);
    expect(onLoadMore).not.toHaveBeenCalled();
    reportAtEnd(true);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('keeps every note keyed by its id, anchored at the end, so the reader keeps their place when the older page arrives', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    scrollTo(3);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    rerender(list(notesBetween(51, 100), onLoadMore, { isLoading: true }));
    await settle();
    expect(thread.options?.getItemKey(2)).toBe('note-53');
    rerender(list(notesBetween(1, 100), onLoadMore));
    await settle();

    // 50 older notes now sit above note 51: every note keeps its key, and the
    // list is anchored at its end, which is what makes the library leave the
    // reader's note where it was
    expect(thread.options?.count).toBe(100);
    expect(thread.options?.getItemKey(52)).toBe('note-53');
    expect(thread.options?.anchorTo).toBe('end');
    expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // The view still shows the same notes, so a report of them asks for nothing
    // more: they are 53 rows from the top of the thread now
    reportRange(53);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('keeps every note on the row it had when an older page lands', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    const rowOf = (text: string) =>
      screen.getByText(text).closest<HTMLElement>('[data-item-index]');
    const row = rowOf('note 53');
    expect(row?.dataset.itemIndex).toBe('2');

    rerender(list(notesBetween(1, 100), onLoadMore));
    await settle();

    // The same row, not one mounted again, now 50 rows further down
    expect(rowOf('note 53')).toBe(row);
    expect(row?.dataset.itemIndex).toBe('52');
    expect(rowOf('note 1')?.dataset.itemIndex).toBe('0');
  });

  it('puts the notes of the last page above the others too, and shows the beginning', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    scrollTo(0);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('beginning-of-conversation')).toBeNull();

    // The last page: the header becomes the beginning of the conversation
    rerender(list(notesBetween(1, 100), onLoadMore, { hasMore: false }));
    await settle();

    expect(thread.options?.count).toBe(100);
    expect(thread.options?.getItemKey(50)).toBe('note-51');
    expect(screen.getAllByTestId('note')[0]).toHaveTextContent('note 1');
    expect(screen.getByTestId('beginning-of-conversation')).toHaveTextContent(
      'This is the beginning of your love story'
    );
  });

  it('shows the beginning of the conversation only once every note is loaded', async () => {
    render(list(notesBetween(51, 100), vi.fn()));
    await settle();

    expect(screen.getAllByTestId('note')).toHaveLength(50);
    expect(screen.queryByTestId('beginning-of-conversation')).toBeNull();
  });

  it('asks for nothing more once the older page has landed, until the reader is at the top again', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    scrollTo(0);
    rerender(list(notesBetween(51, 100), onLoadMore, { isLoading: true }));
    await settle();
    rerender(list(notesBetween(1, 100), onLoadMore));
    await settle();

    // The reader's notes are 50 rows from the top now: a report of them asks nothing
    scrollTo(50);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Scrolled up to the new top: the next page is asked for
    scrollTo(0);
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it('asks once for a page that fails, and again after scrolling away and back', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    scrollTo(0);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // The request runs and fails: no page, older pages still to come, and the
    // top of the thread still on screen.
    rerender(list(notesBetween(51, 100), onLoadMore, { isLoading: true }));
    await settle();
    rerender(list(notesBetween(51, 100), onLoadMore));
    await settle();
    scrollTo(1);
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Away from the top, then back: one retry.
    scrollTo(20);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
    scrollTo(0);
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it('follows a new note arriving at the bottom, with no New message button', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);

    rerender(list(notesBetween(51, 101), onLoadMore));
    await settle();

    // The library follows a note appended to a list at its end when asked; the
    // first note keeps its row
    expect(followOnAppendNow()).toBe(true);
    expect(thread.options?.getItemKey(0)).toBe('note-51');
    expect(thread.options?.getItemKey(50)).toBe('note-101');
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('does not follow a reader who has scrolled up, and shows the New message button instead', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    reportAtEnd(false);
    scrollTo(20);

    rerender(list(notesBetween(51, 101), onLoadMore));
    await settle();

    // The library follows only a list at its end; the list scrolls nowhere itself
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('new-message-indicator')).toBeInTheDocument();
  });

  it('labels the button a scrolled-up reader gets "New message"', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    reportAtEnd(false);
    scrollTo(20);

    rerender(list(notesBetween(51, 101), onLoadMore));
    await settle();

    expect(screen.getByTestId('new-message-indicator')).toHaveTextContent(/^New message$/);
  });

  it('takes the reader to the newest note, and hides the button, when it is tapped', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    reportAtEnd(false);
    scrollTo(20);
    rerender(list(notesBetween(51, 101), onLoadMore));
    await settle();

    thread.instance.scrollToEnd.mockClear();
    act(() => screen.getByTestId('new-message-indicator').click());

    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('hides the New message button once the reader scrolls to the bottom', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = await openAtNewest(onLoadMore);
    reportAtEnd(false);
    rerender(list(notesBetween(51, 101), onLoadMore));
    await settle();
    expect(screen.getByTestId('new-message-indicator')).toBeInTheDocument();

    reportAtEnd(true);

    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('counts a partner note arriving before an unsent note of mine as new', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(
      list([...notesBetween(51, 100), unsent], onLoadMore, { hasMore: false })
    );
    await settle();
    reportAtEnd(true);
    reportAtEnd(false);

    // A refresh puts the server's page first and the unconfirmed note last.
    rerender(list([...notesBetween(51, 101), unsent], onLoadMore, { hasMore: false }));
    await settle();

    expect(screen.getByTestId('new-message-indicator')).toBeInTheDocument();
  });

  it('shows no button for a partner note arriving before an unsent note while at the bottom', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(
      list([...notesBetween(51, 100), unsent], onLoadMore, { hasMore: false })
    );
    await settle();
    reportAtEnd(true);

    rerender(list([...notesBetween(51, 101), unsent], onLoadMore, { hasMore: false }));
    await settle();

    expect(followOnAppendNow()).toBe(true);
    expect(thread.options?.getItemKey(0)).toBe('note-51');
    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
  });

  it('does not count my note being confirmed by the server as new', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(
      list([...notesBetween(51, 100), unsent], onLoadMore, { hasMore: false })
    );
    await settle();
    reportAtEnd(true);
    reportAtEnd(false);

    const confirmed = {
      ...unsent,
      id: 'server-id-1',
      tempId: undefined,
      error: false,
      idempotency_key: unsent.tempId,
    } as LoveNote;
    rerender(list([...notesBetween(51, 100), confirmed], onLoadMore, { hasMore: false }));
    await settle();

    expect(screen.queryByTestId('new-message-indicator')).toBeNull();
    // Not an older page either: the first note keeps its row
    expect(thread.options?.getItemKey(0)).toBe('note-51');
  });

  it('shows the loading spinner above every note while the older page loads', async () => {
    const onLoadMore = vi.fn();
    render(list(notesBetween(51, 100), onLoadMore, { isLoading: true }));
    await settle();

    expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    const shown = screen.getAllByTestId('note').map((note) => note.textContent);
    expect(shown).toHaveLength(50);
    expect(shown[0]).toBe('note 51');
    expect(shown[49]).toBe('note 100');
  });

  it('shows the empty screen for a thread with no notes, and the spinner while the first load runs', async () => {
    const { container, rerender } = render(list([], vi.fn()));
    await settle();
    expect(screen.getByText('No messages to show')).toBeInTheDocument();
    expect(container.querySelector('.animate-spin')).toBeNull();
    expect(screen.queryByTestId('virtualized-list')).toBeNull();

    rerender(list([], vi.fn(), { isLoading: true }));
    await settle();
    expect(screen.queryByText('No messages to show')).toBeNull();
    expect(container.querySelector('.animate-spin')).not.toBeNull();
    expect(screen.queryByTestId('virtualized-list')).toBeNull();
  });
});
