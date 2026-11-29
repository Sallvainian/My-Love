/**
 * The reply to a daily question in Love Notes: the bar above the composer
 * (NoteReplyBar) and the question box on a note (NoteReplyBox, through
 * LoveNoteMessage). Both name the picks from the reader's side.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { HTMLAttributes, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { LoveNote, NoteReplyDay, NoteReplyDraft } from '../../../types/models';
import { LoveNoteMessage } from '../LoveNoteMessage';
import { NoteReplyBar } from '../NoteReplyBar';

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
  it('shows the question and both picks, the own one as "You" and the partner by name', () => {
    render(<NoteReplyBar draft={DRAFT} partnerName="Jessie" onStop={vi.fn()} />);

    const bar = screen.getByTestId('note-reply-bar');
    expect(bar).toHaveTextContent("Replying to today's question");
    expect(screen.getByTestId('note-reply-bar-question')).toHaveTextContent('Coffee or Tea?');
    expect(screen.getByTestId('note-reply-bar-mine')).toHaveTextContent('You: Coffee');
    expect(screen.getByTestId('note-reply-bar-partner')).toHaveTextContent('Jessie: Tea');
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

  it('is not a control: no link or button inside it', () => {
    render(
      <LoveNoteMessage
        message={{ ...NOTE, couple_day_id: 'day-1', replyDay: REPLY_DAY }}
        isOwnMessage={false}
        senderName="Jessie"
        partnerName="Jessie"
      />
    );

    const box = screen.getByTestId('note-reply-box');
    expect(box.querySelector('a, button, [role="button"]')).toBeNull();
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
