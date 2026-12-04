/**
 * MessageList — opening where the reader left it (Back from a reply's question).
 *
 * With a snapshot (`restoreFrom`) the list gives Virtuoso `restoreStateFrom`
 * and not `initialTopMostItemIndex`, starts not at the bottom, counts the end as
 * seen, and asks for older notes once when the Back refresh's load settles if
 * the restored place is near the top. A question box inside a row keeps the
 * place through `KeepThreadPlaceContext`, calling Virtuoso's own `getState`.
 * That Virtuoso then puts the list there is its own business and is checked in
 * a browser: `tests/e2e/notes/love-notes-back-to-reply.spec.ts`.
 *
 * Virtuoso is stood in for by the kit's: a scroll is a `rangeChanged` report.
 */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useContext, type HTMLAttributes, type ReactNode } from 'react';
import type { StateSnapshot } from 'react-virtuoso';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { useAppStore } from '../../../stores/useAppStore';
import {
  followOutputAt,
  reportAtBottom,
  reportRange,
  resetVirtuoso,
  SNAPSHOT,
  virtuoso,
} from './virtuosoKit';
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
      <button type="button" data-testid="box" onClick={() => keepThreadPlace?.()}>
        {message.content}
      </button>
    );
  },
}));

vi.mock('react-virtuoso', async () => (await import('./virtuosoKit')).virtuosoMock);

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
    restoreFrom?: typeof SNAPSHOT | null;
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
  resetVirtuoso();
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  useAppStore.setState({ noteThreadPlace: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  useAppStore.setState({ noteThreadPlace: null });
});

describe('MessageList restored from a snapshot', () => {
  it('hands Virtuoso the snapshot and no initial top item', async () => {
    render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    expect(virtuoso.props?.restoreStateFrom).toBe(SNAPSHOT);
    expect(virtuoso.props).not.toHaveProperty('initialTopMostItemIndex');
  });

  it('opens at the newest note without one', async () => {
    render(list(NOTES));
    await act(async () => {});

    expect(virtuoso.props).not.toHaveProperty('restoreStateFrom');
    expect(virtuoso.props?.initialTopMostItemIndex).toEqual({ index: 'LAST', align: 'end' });
  });

  it('shows the New message button for a note that arrives, and does not follow it', async () => {
    const { rerender } = render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    rerender(list([...NOTES, ...notesBetween(101, 101)], { restoreFrom: SNAPSHOT }));

    expect(screen.getByTestId('new-message-indicator')).toBeInTheDocument();
    expect(followOutputAt(false)).toBe(false);
  });

  it('shows the new thread when the Back refresh replaces it (over a page of new notes)', async () => {
    const { rerender } = render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    const replaced = notesBetween(200, 249);
    rerender(list(replaced, { restoreFrom: SNAPSHOT }));

    expect(virtuoso.props?.data).toBe(replaced);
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

describe('MessageList restored: the list holds its place until it is at the bottom', () => {
  it('does not follow its end when a note arrives', async () => {
    render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    expect(followOutputAt(true)).toBe(false);
  });

  it('does not scroll to its end when the list grows', async () => {
    render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    act(() => virtuoso.props?.totalListHeightChanged?.(5000));

    expect(virtuoso.autoscrollToBottom).not.toHaveBeenCalled();
  });

  it('follows again once Virtuoso reports the bottom', async () => {
    render(list(NOTES, { restoreFrom: SNAPSHOT }));
    await act(async () => {});

    reportAtBottom(true);

    expect(followOutputAt(true)).toBe('auto');
    act(() => virtuoso.props?.totalListHeightChanged?.(5000));
    expect(virtuoso.autoscrollToBottom).toHaveBeenCalledTimes(1);
  });

  it('on a list opened at the newest note, follows its end and scrolls to it', async () => {
    render(list(NOTES));
    await act(async () => {});

    expect(followOutputAt(true)).toBe('auto');
    act(() => virtuoso.props?.totalListHeightChanged?.(5000));
    expect(virtuoso.autoscrollToBottom).toHaveBeenCalledTimes(1);
  });
});

describe('MessageList restored: one ask for older notes once the refresh settles', () => {
  /** Mounts restored, then the Back refresh starts (loading) and the range is reported. */
  async function openRestored(onLoadMore: () => void, row: number) {
    const options = { restoreFrom: SNAPSHOT, onLoadMore };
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
    const options = { restoreFrom: SNAPSHOT, onLoadMore };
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
    const options = { restoreFrom: SNAPSHOT, onLoadMore };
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
  it('asks Virtuoso for its state and keeps the snapshot in the store', async () => {
    const user = userEvent.setup();
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(virtuoso.getState).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().noteThreadPlace).toBe(SNAPSHOT);
  });

  // Virtuoso reads a restored position of exactly 0 as no place at all and
  // opens at the very top, above the first note (DW-626)
  it('keeps a place Virtuoso gives as position 0 one pixel off, with its measured sizes', async () => {
    const user = userEvent.setup();
    const atFirstNote: StateSnapshot = { ranges: SNAPSHOT.ranges, scrollTop: 0 };
    virtuoso.getState.mockImplementationOnce((callback) => callback(atFirstNote));
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(virtuoso.getState).toHaveBeenCalledTimes(1);
    expect(useAppStore.getState().noteThreadPlace).toEqual({
      ranges: SNAPSHOT.ranges,
      scrollTop: 1,
    });
  });

  it('keeps a place above the first note, a negative position, as Virtuoso gives it', async () => {
    const user = userEvent.setup();
    const inHeader: StateSnapshot = { ranges: SNAPSHOT.ranges, scrollTop: -40 };
    virtuoso.getState.mockImplementationOnce((callback) => callback(inHeader));
    render(list(NOTES));
    await act(async () => {});

    await user.click(screen.getAllByTestId('box')[0]);

    expect(useAppStore.getState().noteThreadPlace).toBe(inHeader);
  });
});
