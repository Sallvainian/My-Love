/**
 * MessageList — older notes after an offline scroll (ticket 11).
 *
 * Offline the store answers a load-more with no change at all, so a request
 * made offline must not count as asked: back online, the next scroll up
 * has to load the older page.
 *
 * The real component runs; Virtuoso is stood in for by the kit's, and a scroll
 * is a `rangeChanged` report.
 */
import { act, render } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { reportAtBottom, reportRange, resetVirtuoso } from './virtuosoKit';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('react-virtuoso', async () => (await import('./virtuosoKit')).virtuosoMock);

import { MessageList } from '../MessageList';

const notes: LoveNote[] = ['1', '2', '3'].map((id) => ({
  id,
  from_user_id: 'partner',
  to_user_id: 'me',
  content: `note ${id}`,
  created_at: `2026-09-20T10:00:0${id}.000Z`,
}));

function list(onLoadMore: () => void) {
  return (
    <MessageList
      notes={notes}
      currentUserId="me"
      partnerName="Partner"
      userName="Me"
      isLoading={false}
      hasMore
      onLoadMore={onLoadMore}
    />
  );
}

let online = true;

beforeEach(() => {
  vi.useFakeTimers();
  resetVirtuoso();
  online = true;
  vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('MessageList load-more across a reconnect', () => {
  it('asks for nothing offline, and loads the older page on the next scroll once online', async () => {
    online = false;
    const onLoadMore = vi.fn();
    const { rerender } = render(list(onLoadMore));
    reportAtBottom(true);

    // The reader reached the top offline: no load, and a further scroll
    // offline asks for nothing either.
    reportRange(0);
    rerender(list(onLoadMore));
    reportRange(1);
    expect(onLoadMore).not.toHaveBeenCalled();

    // Back online: the network status settles after its debounce.
    online = true;
    await act(async () => {
      window.dispatchEvent(new Event('online'));
      await vi.runAllTimersAsync();
    });
    // The next scroll up.
    reportRange(0);

    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });

  it('online, loads the older page as before', () => {
    const onLoadMore = vi.fn();
    render(list(onLoadMore));
    reportAtBottom(true);
    reportRange(0);
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
