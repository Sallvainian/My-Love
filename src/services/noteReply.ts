/**
 * Reply-to-a-daily-question helpers for Love Notes (AD-14, AD-16).
 *
 * A love note stores only the id of the day it replies to. The question box is
 * built from a day snapshot: Daily's own snapshot for a reply being written, or
 * `get_daily_day_by_id` for a note that arrived. Both give the reader's own
 * pick first, so the box always names picks from the reader's side.
 *
 * @module services/noteReply
 */

import type { DailyDaySnapshot } from '../api/validation/dailyQuestionSchemas';
import type { NoteReplyDay, NoteReplyDraft } from '../types/models';
import { parseEventDate } from './eventsService';

/**
 * The box's content for a snapshot, or null while a pick is missing (a day
 * only one partner has answered gives no partner pick, and no reply can name it).
 */
export function replyDayFromSnapshot(snapshot: DailyDaySnapshot): NoteReplyDay | null {
  if (snapshot.my_choice === null || snapshot.partner_choice === null) return null;
  return {
    day: snapshot.day,
    question: { this: snapshot.question.this, that: snapshot.question.that },
    myChoice: snapshot.my_choice,
    partnerChoice: snapshot.partner_choice,
  };
}

/** The reply bar's draft for a snapshot the reveal shows, or null when it has no two picks. */
export function noteReplyDraftFromSnapshot(snapshot: DailyDaySnapshot): NoteReplyDraft | null {
  const replyDay = replyDayFromSnapshot(snapshot);
  return replyDay ? { dayId: snapshot.day_id, ...replyDay } : null;
}

/** The draft without its id: what the sender's own note shows before the server answers. */
export function replyDayFromDraft(draft: NoteReplyDraft): NoteReplyDay {
  return {
    day: draft.day,
    question: { this: draft.question.this, that: draft.question.that },
    myChoice: draft.myChoice,
    partnerChoice: draft.partnerChoice,
  };
}

/** The question as Daily shows it: "Coffee or Tea?". */
export function questionLine(replyDay: NoteReplyDay): string {
  return `${replyDay.question.this} or ${replyDay.question.that}?`;
}

/** "Nov 5" for a `YYYY-MM-DD` day; the raw string when it is not a date. */
export function formatReplyDay(day: string): string {
  const parsed = parseEventDate(day);
  return parsed ? parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : day;
}

/** The text a person picked: the question's first or second answer. */
export function pickText(replyDay: NoteReplyDay, choice: 'this' | 'that'): string {
  return replyDay.question[choice];
}
