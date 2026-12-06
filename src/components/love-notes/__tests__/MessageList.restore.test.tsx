/**
 * MessageList — opening where the reader left it (Back from a reply's question).
 *
 * With a kept place (`restoreFrom`) at the width it was kept at, the list
 * gives TanStack Virtual the kept offset and measured rows (`initialOffset`,
 * `initialMeasurementsCache`) and scrolls nowhere itself; at another width (the
 * wrapper's `clientWidth`, stubbed), it opens with `scrollToIndex` on the
 * tapped note's index with `align: 'start'` and no kept offset, unless the
 * note is gone, when the kept place is used. Either way it starts not at the
 * end, counts the end as seen, and asks for older notes once when the Back
 * refresh's load settles if the restored place is near the top. A question
 * box inside a row keeps the place through `KeepThreadPlaceContext` with its
 * note's id, calling the library's own `takeSnapshot`, reading its
 * `scrollOffset` and the list's width.
 * That the library then puts the list there is its own business and is
 * checked in a browser: `tests/e2e/notes/love-notes-back-to-reply.spec.ts`.
 *
 * `useVirtualizer` is stood in for by the kit's: a scroll is an `onChange`
 * report of the range.
 */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext, type HTMLAttributes, type ReactNode } from 'react';
import type { NoteThreadPlace } from '../../../stores/slices/notesSlice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { useAppStore } from '../../../stores/useAppStore';
import {
  followOnAppendNow,
  KEPT_PLACE,
  MEASUREMENTS,
  reportAtEnd,
  reportRange,
  resetThread,
  resizeThread,
  SCROLL_OFFSET,
  stubResizeObserver,
  stubThreadWidth,
  thread,
} from './threadListKit';
import { KeepThreadPlaceContext } from '../threadPlace';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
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

// A row with a stand-in for the question box: it keeps the place through the context
vi.mock('../LoveNoteMessage', () => ({
  LoveNoteMessage: function Row({ message }: { message: LoveNote }) {
    const keepThreadPlace = useContext(KeepThreadPlaceContext);
    return (
      <button type="button" data-testid="box" onClick={() => keepThreadPlace?.(message.id)}>
        {message.content}
      </button>
    );
  },
}));

vi.mock('@tanstack/react-virtual', async () => (await import('./threadListKit')).virtualizerMock);

import { MessageList } from '../MessageList';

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

const NOTES = notesBetween(51, 100);

function list(
  notes: LoveNote[],
  {
    isLoading = false,
    hasMore = true,
    restoreFrom,
    onLoadMore,
  }: {
    isLoading?: boolean;
    hasMore?: boolean;
    restoreFrom?: NoteThreadPlace | null;
    onLoadMore?: () => void;
  } = {}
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
      restoreFrom={restoreFrom}
    />
  );
}

let online = true;

beforeEach(() => {
  resetThread();
  stubResizeObserver();
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  useAppStore.setState({ noteThreadPlace: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  useAppStore.setState({ noteThreadPlace: null });
});

/** The list opened from this kept place: its offset and measured rows, and no scroll of its own. */
function expectOpenedFrom(place: NoteThreadPlace) {
  expect(thread.options?.enabled).toBe(true);
  expect(thread.options?.initialOffset).toBe(place.offset);
  expect(thread.options?.initialMeasurementsCache).toBe(place.measurements);
  expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
  expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
}

describe('MessageList restored from a kept place', () => {
  it('hands the library the kept offset and measured rows, and scrolls nowhere itself', async () => {
    render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    expectOpenedFrom(KEPT_PLACE);
    // The library starts only once the opening is decided
    expect(thread.renders[0]?.enabled).toBe(false);
  });

  it('opens at the newest note without one', async () => {
    render(list(NOTES));
    await act(async () => {});

    expect(thread.options?.initialOffset).toBeUndefined();
    expect(thread.options?.initialMeasurementsCache).toBeUndefined();
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
    expect(thread.instance.scrollToIndex).not.toHaveBeenCalled();
  });
});

describe('MessageList restored: the width decides how it opens', () => {
  /** A place kept on note-80 (index 29 of NOTES) at a list 476 px wide. */
  const AT_NOTE_80: NoteThreadPlace = {
    offset: 2900,
    measurements: MEASUREMENTS,
    noteId: 'note-80',
    width: 476,
  };

  /** The list opened with note-80 at the top of the view, and no kept offset. */
  function expectOpenedAtNote80() {
    expect(thread.instance.scrollToIndex).toHaveBeenCalledTimes(1);
    expect(thread.instance.scrollToIndex).toHaveBeenCalledWith(29, { align: 'start' });
    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
    expect(thread.options?.initialOffset).toBeUndefined();
    expect(thread.options?.initialMeasurementsCache).toBeUndefined();
  }

  it('at the width the place was kept at, hands the library the kept offset and measured rows', async () => {
    stubThreadWidth(476);
    render(list(NOTES, { restoreFrom: AT_NOTE_80 }));
    await act(async () => {});

    expectOpenedFrom(AT_NOTE_80);
  });

  it("at another width, opens with the tapped note's index at the top and no kept offset", async () => {
    stubThreadWidth(878);
    render(list(NOTES, { restoreFrom: AT_NOTE_80 }));
    await act(async () => {});

    // The index, from 0 at the oldest note
    expectOpenedAtNote80();
  });

  it('at another width, with the tapped note gone from the thread, falls back to the kept place', async () => {
    stubThreadWidth(878);
    const gone = { ...AT_NOTE_80, noteId: 'note-gone' };
    render(list(NOTES, { restoreFrom: gone }));
    await act(async () => {});

    expectOpenedFrom(gone);
  });

  it('keeps the opening it decided at mount when the width changes later', async () => {
    const wide = stubThreadWidth(878);
    const { rerender } = render(list(NOTES, { restoreFrom: AT_NOTE_80 }));
    await act(async () => {});
    wide.mockRestore();
    stubThreadWidth(476);

    rerender(list([...NOTES, ...notesBetween(101, 101)], { restoreFrom: AT_NOTE_80 }));
    await act(async () => {});

    expectOpenedAtNote80();
  });

  it('at another width, holds its place as a kept-place restore does', async () => {
    stubThreadWidth(878);
    render(list(NOTES, { restoreFrom: AT_NOTE_80 }));
    await act(async () => {});
    thread.instance.scrollToIndex.mockClear();

    expect(followOnAppendNow()).toBe(false);
    resizeThread();
    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
  });

  it('shows the New message button for a note that arrives, and does not follow it', async () => {
    const { rerender } = render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    rerender(list([...NOTES, ...notesBetween(101, 101)], { restoreFrom: KEPT_PLACE }));

    expect(screen.getByTestId('new-message-indicator')).toBeInTheDocument();
    expect(followOnAppendNow()).toBe(false);
    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
  });

  it('shows the new thread when the Back refresh replaces it (over a page of new notes)', async () => {
    const { rerender } = render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    const replaced = notesBetween(200, 249);
    rerender(list(replaced, { restoreFrom: KEPT_PLACE }));

    expect(thread.options?.count).toBe(replaced.length);
    expect(thread.options?.getItemKey(49)).toBe('note-249');
    expect(screen.getByText('note 249')).toBeInTheDocument();
    expect(screen.queryByText('note 100')).not.toBeInTheDocument();
  });

  it('shows no button for a note that arrives on a list opened at the newest note', async () => {
    const { rerender } = render(list(NOTES));
    await act(async () => {});

    rerender(list([...NOTES, ...notesBetween(101, 101)]));

    expect(screen.queryByTestId('new-message-indicator')).not.toBeInTheDocument();
  });
});

describe('MessageList restored: the list holds its place until it is at the end', () => {
  it('does not follow its end when a note arrives', async () => {
    render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    expect(followOnAppendNow()).toBe(false);
  });

  it("does not scroll to its end when the list's height changes", async () => {
    render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    resizeThread();

    expect(thread.instance.scrollToEnd).not.toHaveBeenCalled();
  });

  it('follows again once the library reports the end', async () => {
    render(list(NOTES, { restoreFrom: KEPT_PLACE }));
    await act(async () => {});

    reportAtEnd(true);

    expect(followOnAppendNow()).toBe(true);
    resizeThread();
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
  });

  it('on a list opened at the newest note, follows its end and scrolls to it', async () => {
    render(list(NOTES));
    await act(async () => {});
    thread.instance.scrollToEnd.mockClear();

    expect(followOnAppendNow()).toBe(true);
    resizeThread();
    expect(thread.instance.scrollToEnd).toHaveBeenCalledTimes(1);
  });
});

describe('MessageList restored: one ask for older notes once the refresh settles', () => {
  /** Mounts restored, then the Back refresh starts (loading) and the range is reported. */
  async function openRestored(onLoadMore: () => void, row: number) {
    const options = { restoreFrom: KEPT_PLACE, onLoadMore };
    const rendered = render(list(NOTES, options));
    await act(async () => {});
    rendered.rerender(list(NOTES, { ...options, isLoading: true }));
    reportRange(row);
    return {
      ...rendered,
      settle: () => rendered.rerender(list(NOTES, options)),
      load: () => rendered.rerender(list(NOTES, { ...options, isLoading: true })),
    };
  }

  it('asks once when the load settles with the range near the top, and not again', async () => {
    const onLoadMore = vi.fn();
    const opened = await openRestored(onLoadMore, 4);
    expect(onLoadMore).not.toHaveBeenCalled();

    opened.settle();
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Another load settling asks for nothing: the reader has not scrolled
    opened.load();
    opened.settle();
    expect(onLoadMore).toHaveBeenCalledTimes(1);

    // Away from the top and back: asked again
    reportRange(30);
    reportRange(4);
    expect(onLoadMore).toHaveBeenCalledTimes(2);
  });

  it('asks for nothing at a range reported before the refresh starts, but once it settles', async () => {
    const onLoadMore = vi.fn();
    const options = { restoreFrom: KEPT_PLACE, onLoadMore };
    const { rerender } = render(list(NOTES, options));
    await act(async () => {});

    reportRange(4);
    expect(onLoadMore).not.toHaveBeenCalled();

    rerender(list(NOTES, { ...options, isLoading: true }));
    rerender(list(NOTES, options));

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('asks once at the first range reported after the refresh has settled', async () => {
    const onLoadMore = vi.fn();
    const options = { restoreFrom: KEPT_PLACE, onLoadMore };
    const { rerender } = render(list(NOTES, options));
    await act(async () => {});
    rerender(list(NOTES, { ...options, isLoading: true }));
    rerender(list(NOTES, options));
    expect(onLoadMore).not.toHaveBeenCalled();

    reportRange(4);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('asks for nothing when the restored place is far from the top', async () => {
    const onLoadMore = vi.fn();
    const opened = await openRestored(onLoadMore, 30);

    opened.settle();

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('asks for nothing offline', async () => {
    online = false;
    const onLoadMore = vi.fn();
    const opened = await openRestored(onLoadMore, 4);

    opened.settle();

    expect(onLoadMore).not.toHaveBeenCalled();
  });

  it('asks for nothing when a list opened at the newest note finishes a load near the top', async () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(list(NOTES, { onLoadMore }));
    await act(async () => {});
    rerender(list(NOTES, { onLoadMore, isLoading: true }));
    reportRange(4);
    rerender(list(NOTES, { onLoadMore }));

    expect(onLoadMore).not.toHaveBeenCalled();
  });
});

describe('the question box keeps the thread place', () => {
  it('asks the library for its measured rows and keeps them, with its offset, in the store', async () => {
    const user = userEvent.setup();
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(thread.instance.takeSnapshot).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().noteThreadPlace?.measurements).toBe(MEASUREMENTS);
    expect(useAppStore.getState().noteThreadPlace?.offset).toBe(SCROLL_OFFSET);
  });

  it("keeps the tapped box's note id and the list's width beside its offset and measured rows", async () => {
    const user = userEvent.setup();
    stubThreadWidth(476);
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getByText('note 80'));

    expect(useAppStore.getState().noteThreadPlace).toEqual({
      offset: SCROLL_OFFSET,
      measurements: MEASUREMENTS,
      noteId: 'note-80',
      width: 476,
    });
  });

  it('keeps the offset at the very top, 0, as the library gives it', async () => {
    const user = userEvent.setup();
    thread.instance.scrollOffset = 0;
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(useAppStore.getState().noteThreadPlace?.offset).toBe(0);
    expect(useAppStore.getState().noteThreadPlace?.measurements).toBe(MEASUREMENTS);
  });

  it('keeps an offset of 0 while the library has none yet', async () => {
    const user = userEvent.setup();
    thread.instance.scrollOffset = null;
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(useAppStore.getState().noteThreadPlace?.offset).toBe(0);
  });
});
