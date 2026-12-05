/**
 * The question box on a note keeps the thread's place, with its note's id,
 * before it navigates, so the Back that returns to Love Notes finds the note.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useAppStore } from '../../../stores/useAppStore';
import type { NoteReplyDay } from '../../../types/models';
import { NoteReplyBox } from '../NoteReplyBox';
import { KeepThreadPlaceContext } from '../threadPlace';

const EARLIER: NoteReplyDay = {
  day: '2026-11-05',
  question: { this: 'Coffee', that: 'Tea' },
  myChoice: 'this',
  partnerChoice: 'that',
};

const reset = () => {
  window.history.replaceState(null, '', '/');
  useAppStore.setState({ currentView: 'home', partnerPath: '', partnerHistoryTarget: null });
};

describe('NoteReplyBox keeps the thread place', () => {
  beforeEach(() => {
    reset();
    window.history.replaceState(null, '', '/notes');
    useAppStore.setState({ currentView: 'notes' });
  });
  afterEach(() => {
    vi.useRealTimers();
    reset();
  });

  it("keeps the place, with its note's id, before opening Daily for the device's date", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    const keep = vi.fn((_noteId: string) => calls.push(`keep@${window.location.pathname}`));
    // Only `Date` is faked, at noon of the day the box names, so the box reads the same date.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 6, 12));
    render(
      <KeepThreadPlaceContext.Provider value={keep}>
        <NoteReplyBox
          replyDay={{ ...EARLIER, day: '2026-11-06' }}
          partnerName="Jessie"
          dayId="day-1"
          noteId="note-7"
        />
      </KeepThreadPlaceContext.Provider>
    );

    await user.click(screen.getByTestId('note-reply-box'));

    expect(keep).toHaveBeenCalledTimes(1);
    expect(keep).toHaveBeenCalledWith('note-7');
    expect(calls).toEqual(['keep@/notes']);
    expect(window.location.pathname).toBe('/daily');
  });

  it("keeps the place, with its note's id, before opening Past questions for an earlier day", async () => {
    const user = userEvent.setup();
    const calls: string[] = [];
    const keep = vi.fn((_noteId: string) => calls.push(`keep@${window.location.pathname}`));
    render(
      <KeepThreadPlaceContext.Provider value={keep}>
        <NoteReplyBox replyDay={EARLIER} partnerName="Jessie" dayId="day-1" noteId="note-7" />
      </KeepThreadPlaceContext.Provider>
    );

    await user.click(screen.getByTestId('note-reply-box'));

    expect(keep).toHaveBeenCalledTimes(1);
    expect(keep).toHaveBeenCalledWith('note-7');
    expect(calls).toEqual(['keep@/notes']);
    expect(window.location.pathname).toBe('/partner/history');
  });

  it('still navigates with no provider around it', async () => {
    const user = userEvent.setup();
    render(<NoteReplyBox replyDay={EARLIER} partnerName="Jessie" dayId="day-1" noteId="note-7" />);

    await user.click(screen.getByTestId('note-reply-box'));

    expect(window.location.pathname).toBe('/partner/history');
  });
});
