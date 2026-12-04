/**
 * The reply to a daily question in Love Notes: the bar above the composer
 * (NoteReplyBar) and the question box on a note (NoteReplyBox, through
 * LoveNoteMessage). Both name the picks from the reader's side.
 */
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote, NoteReplyDay, NoteReplyDraft } from '../../../types/models';
import { LoveNoteMessage } from '../LoveNoteMessage';
import { NoteReplyBar } from '../NoteReplyBar';
import { useAppStore } from '../../../stores/useAppStore';

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

const REPLY_DAY: NoteReplyDay = {
  day: '2026-11-05',
  question: { this: 'Coffee', that: 'Tea' },
  myChoice: 'this',
  partnerChoice: 'that',
};
const DRAFT: NoteReplyDraft = { dayId: 'day-1', ...REPLY_DAY };

const NOTE: LoveNote = {
  id: 'note-1',
  from_user_id: 'user-a',
  to_user_id: 'user-b',
  content: 'Same here!',
  created_at: '2026-11-05T10:30:00Z',
};

describe('NoteReplyBar', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the question and both picks, the own one as "You" and the partner by name', () => {
    // Only `Date` is faked, at noon of the draft's day, so the bar reads it as today.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 5, 12));
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);

    const bar = screen.getByTestId('note-reply-bar');
    expect(bar).toHaveTextContent("Replying to today's question");
    expect(screen.getByTestId('note-reply-bar-heading')).toHaveTextContent(
      /^Replying to today's question$/
    );
    expect(screen.getByTestId('note-reply-bar-question')).toHaveTextContent('Coffee or Tea?');
    expect(screen.getByTestId('note-reply-bar-mine')).toHaveTextContent('You: Coffee');
    expect(screen.getByTestId('note-reply-bar-partner')).toHaveTextContent('Jessie: Tea');
  });

  it("names the question's date when its day is no longer the device's date (DW-576)", () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 6, 0, 5));
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);

    expect(screen.getByTestId('note-reply-bar-heading')).toHaveTextContent(
      /^Replying to the question from Nov 5$/
    );
    expect(screen.getByTestId('note-reply-bar')).not.toHaveTextContent('today');
    // The rest of the bar is the same on any day.
    expect(screen.getByTestId('note-reply-bar-question')).toHaveTextContent('Coffee or Tea?');
    expect(screen.getByTestId('note-reply-bar-mine')).toHaveTextContent('You: Coffee');
    expect(screen.getByTestId('note-reply-bar-partner')).toHaveTextContent('Jessie: Tea');
  });

  it("changes its heading at the device's midnight while it stays on screen (DW-576)", () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 10, 5, 23, 59, 30));
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);
    const heading = screen.getByTestId('note-reply-bar-heading');
    expect(heading).toHaveTextContent(/^Replying to today's question$/);

    // One second short of midnight it is still today's.
    act(() => {
      vi.advanceTimersByTime(29_000);
    });
    expect(heading).toHaveTextContent(/^Replying to today's question$/);

    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(heading).toHaveTextContent(/^Replying to the question from Nov 5$/);
  });

  it('waits out the rest of the day when its midnight timer fires a moment early (DW-576)', () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(new Date(2026, 10, 5, 23, 59, 30));
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);
    const heading = screen.getByTestId('note-reply-bar-heading');
    expect(heading).toHaveTextContent(/^Replying to today's question$/);

    // The device's clock falls 10 ms behind the timer: setting the faked clock
    // back keeps the timer's remaining wait, so its 30 s end at 23:59:59.990.
    vi.setSystemTime(new Date(2026, 10, 5, 23, 59, 29, 990));
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    // The timer has fired with the date still Nov 5: nothing changes yet.
    expect(new Date().getDate(), 'premise: the wait ended before the date turned').toBe(5);
    expect(heading).toHaveTextContent(/^Replying to today's question$/);

    // The bar waited again for the rest of the day.
    act(() => {
      vi.advanceTimersByTime(10);
    });
    expect(heading).toHaveTextContent(/^Replying to the question from Nov 5$/);
  });

  it('reads the date again when the page comes back to the front past midnight (DW-576)', () => {
    // Only `Date` is faked, so no midnight timer fires: the return to the front alone
    // moves the heading, as on a phone whose timers slept with the page.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 5, 23, 59));
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);
    const heading = screen.getByTestId('note-reply-bar-heading');
    expect(heading).toHaveTextContent(/^Replying to today's question$/);

    vi.setSystemTime(new Date(2026, 10, 6, 7));
    expect(document.visibilityState).toBe('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(heading).toHaveTextContent(/^Replying to the question from Nov 5$/);
  });

  it('the X stops replying and is a 44px target', async () => {
    const user = userEvent.setup();
    const onStop = vi.fn();
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={onStop} />);

    const stop = screen.getByRole('button', { name: 'Stop replying to the question' });
    expect(stop).toHaveClass('h-11', 'w-11');
    await user.click(stop);

    expect(onStop).toHaveBeenCalledTimes(1);
  });
});

describe('the question box on a note', () => {
  it('shows the date, the question and both picks from the reader\'s side', () => {
    render(
      <LoveNoteMessage
        message={{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }}
        isOwnMessage={true}
        senderName="You"
        partnerName="Jessie"
      />
    );

    expect(screen.getByTestId('note-reply-box-date')).toHaveTextContent('Daily question · Nov 5');
    expect(screen.getByTestId('note-reply-box-question')).toHaveTextContent('Coffee or Tea?');
    expect(screen.getByTestId('note-reply-box-mine')).toHaveTextContent('You: Coffee');
    expect(screen.getByTestId('note-reply-box-partner')).toHaveTextContent('Jessie: Tea');
  });

  it('is not a control without a day id: no link or button inside it', () => {
    render(
      <LoveNoteMessage
        message={{ ...NOTE, replyDay: REPLY_DAY }}
        isOwnMessage={false}
        senderName="Jessie"
        partnerName="Jessie"
      />
    );

    const box = screen.getByTestId('note-reply-box');
    expect(box.tagName).not.toBe('BUTTON');
    expect(box.querySelector('a, button, [role="button"]')).toBeNull();
  });

  describe('tapped', () => {
    beforeEach(() => {
      window.history.replaceState(null, '', '/notes');
      useAppStore.setState({ currentView: 'notes', partnerPath: '', partnerHistoryTarget: null });
    });
    afterEach(() => {
      vi.useRealTimers();
      window.history.replaceState(null, '', '/');
      useAppStore.setState({ currentView: 'home', partnerPath: '', partnerHistoryTarget: null });
    });

    it('is a button with the day id, named by the date, keeping its test id', () => {
      render(
        <LoveNoteMessage
          message={{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }}
          isOwnMessage={false}
          senderName="Jessie"
          partnerName="Jessie"
        />
      );

      const box = screen.getByTestId('note-reply-box');
      expect(box.tagName).toBe('BUTTON');
      expect(box).toHaveAttribute('type', 'button');
      expect(box).toHaveAccessibleName('Open the daily question of Nov 5');
    });

    it("opens Daily on top of Love Notes when the day is the device's date", async () => {
      const user = userEvent.setup();
      // Only `Date` is faked, at noon of the day the note names, so the box reads the same date.
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 10, 5, 12));
      const today = { ...REPLY_DAY, day: '2026-11-05' };
      const before = window.history.length;
      render(
        <LoveNoteMessage
          message={{ ...NOTE, couple_day_id: 'day-1', replyDay: today }}
          isOwnMessage={true}
          senderName="You"
          partnerName="Jessie"
        />
      );

      await user.click(screen.getByTestId('note-reply-box'));

      expect(window.history.length).toBe(before + 1);
      expect(window.location.pathname).toBe('/daily');
      expect(window.history.state).toMatchObject({ view: 'daily', inApp: true, depth: 1 });
      expect(useAppStore.getState().currentView).toBe('daily');
      expect(useAppStore.getState().partnerHistoryTarget).toBeNull();
    });

    it('opens Past questions with the day as the scroll target for an earlier day', async () => {
      const user = userEvent.setup();
      const before = window.history.length;
      render(
        <LoveNoteMessage
          message={{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }}
          isOwnMessage={false}
          senderName="Jessie"
          partnerName="Jessie"
        />
      );

      await user.click(screen.getByTestId('note-reply-box'));

      expect(window.history.length).toBe(before + 1);
      expect(window.location.pathname).toBe('/partner/history');
      expect(window.history.state).toMatchObject({ inApp: true, depth: 1 });
      expect(useAppStore.getState().currentView).toBe('partner');
      expect(useAppStore.getState().partnerPath).toBe('history');
      expect(useAppStore.getState().partnerHistoryTarget).toEqual({
        dayId: 'day-1',
        day: '2026-11-05',
      });
    });

    it('on a picture reply, the box opens the day and the picture still opens the viewer', async () => {
      const user = userEvent.setup();
      render(
        <LoveNoteMessage
          message={{
            ...NOTE,
            content: '',
            imagePreviewUrl: 'blob:http://localhost/preview-1',
            couple_day_id: 'day-1',
            replyDay: REPLY_DAY,
          }}
          isOwnMessage={true}
          senderName="You"
          partnerName="Jessie"
        />
      );

      await user.click(await screen.findByRole('button', { name: /view full size/i }));
      expect(screen.getByTestId('fullscreen-image-viewer')).toBeInTheDocument();
      expect(window.location.pathname).toBe('/notes');
      expect(useAppStore.getState().partnerHistoryTarget).toBeNull();

      await user.click(screen.getByTestId('note-reply-box'));
      expect(window.location.pathname).toBe('/partner/history');
      expect(useAppStore.getState().partnerHistoryTarget).toEqual({
        dayId: 'day-1',
        day: '2026-11-05',
      });
    });
  });

  it('sits above the bubble, with the note text in the bubble', () => {
    render(
      <LoveNoteMessage
        message={{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }}
        isOwnMessage={true}
        senderName="You"
      />
    );

    const box = screen.getByTestId('note-reply-box');
    const bubble = screen.getByTestId('love-note-bubble');
    expect(box.compareDocumentPosition(bubble) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByTestId('love-note-text')).toHaveTextContent('Same here!');
  });

  it.each([
    ['an ordinary note', NOTE],
    ['a note whose box is not read yet', { ...NOTE, couple_day_id: 'day-1' }],
    ['a note whose day is gone', { ...NOTE, couple_day_id: 'day-1', replyDay: null }],
  ])('shows no box for %s', (_label, message) => {
    render(<LoveNoteMessage message={message} isOwnMessage={true} senderName="You" />);

    expect(screen.queryByTestId('note-reply-box')).toBeNull();
    expect(screen.getByTestId('love-note-text')).toHaveTextContent('Same here!');
  });
});
