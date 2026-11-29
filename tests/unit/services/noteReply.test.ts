/** The reply helpers: snapshot to box, draft, and the date shown. */
import { describe, expect, it } from 'vitest';
import {
  formatReplyDay,
  noteReplyDraftFromSnapshot,
  questionLine,
  replyDayFromDraft,
  replyDayFromSnapshot,
} from '../../../src/services/noteReply';
import { dailySnapshot, DAY_ID, revealSnapshot, waitingSnapshot } from '../stores/dailyQuestionFixture';

describe('noteReply', () => {
  it('builds the box from a revealed snapshot, the reader\'s own pick first', () => {
    expect(replyDayFromSnapshot(revealSnapshot('that', 'this'))).toEqual({
      day: '2026-11-05',
      question: { this: 'Beach day', that: 'Mountain day' },
      myChoice: 'that',
      partnerChoice: 'this',
    });
  });

  it.each([
    ['nobody picked', dailySnapshot()],
    ['only the reader picked', waitingSnapshot('this')],
    ['only the partner picked', dailySnapshot({ state: 'partner' })],
  ])('builds no box when %s', (_label, snapshot) => {
    expect(replyDayFromSnapshot(snapshot)).toBeNull();
    expect(noteReplyDraftFromSnapshot(snapshot)).toBeNull();
  });

  it('the draft is the box plus the day id, and the box is the draft minus it', () => {
    const draft = noteReplyDraftFromSnapshot(revealSnapshot('this', 'that'));

    expect(draft).toMatchObject({ dayId: DAY_ID, myChoice: 'this', partnerChoice: 'that' });
    expect(replyDayFromDraft(draft!)).not.toHaveProperty('dayId');
    expect(replyDayFromDraft(draft!)).toEqual(replyDayFromSnapshot(revealSnapshot('this', 'that')));
  });

  it('names the date without the year, as a local calendar day', () => {
    expect(formatReplyDay('2026-11-05')).toBe('Nov 5');
    expect(formatReplyDay('2026-01-01')).toBe('Jan 1');
  });

  it('shows what it was given when the day is not a date', () => {
    expect(formatReplyDay('someday')).toBe('someday');
  });

  it('writes the question as Daily does', () => {
    expect(questionLine(replyDayFromSnapshot(revealSnapshot('this', 'this'))!)).toBe(
      'Beach day or Mountain day?'
    );
  });
});
