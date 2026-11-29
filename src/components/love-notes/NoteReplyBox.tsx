/**
 * NoteReplyBox
 *
 * The question box on a love note that replies to a daily-question day: the
 * day's date, the question, and both picks named from the reader's side
 * ("You: Coffee · Jessie: Tea"). Not interactive: tapping it is a later story.
 *
 * `PickChips` is shared with the reply bar above the composer.
 */

import type { ReactElement } from 'react';
import { formatReplyDay, pickText, questionLine } from '../../services/noteReply';
import type { NoteReplyDay } from '../../types/models';

/**
 * The reader's own pick, then the partner's. Each chip truncates, so the row
 * keeps a fixed height whatever the picks say (MessageList budgets for it).
 */
export function PickChips({
  replyDay,
  partnerName,
  testIdPrefix,
}: {
  replyDay: NoteReplyDay;
  partnerName: string;
  testIdPrefix: string;
}): ReactElement {
  return (
    <div className="flex min-w-0 gap-2">
      <span
        className="min-w-0 truncate rounded-full bg-tint px-3 py-1 text-[13px] leading-5 font-semibold text-accent"
        data-testid={`${testIdPrefix}-mine`}
      >
        You: {pickText(replyDay, replyDay.myChoice)}
      </span>
      <span
        className="min-w-0 truncate rounded-full bg-ptint px-3 py-1 text-[13px] leading-5 font-semibold text-partner"
        data-testid={`${testIdPrefix}-partner`}
      >
        {partnerName}: {pickText(replyDay, replyDay.partnerChoice)}
      </span>
    </div>
  );
}

export function NoteReplyBox({
  replyDay,
  partnerName,
}: {
  replyDay: NoteReplyDay;
  partnerName: string;
}): ReactElement {
  return (
    <div
      className="mb-1.5 flex w-[78%] flex-col gap-1 rounded-[16px] bg-card p-3 outline-1 -outline-offset-1 outline-line"
      data-testid="note-reply-box"
    >
      <p
        className="text-xs leading-4 font-semibold text-fire-ink"
        data-testid="note-reply-box-date"
      >
        Daily question · {formatReplyDay(replyDay.day)}
      </p>
      <p
        className="line-clamp-2 text-[15px] leading-5 font-semibold text-ink"
        data-testid="note-reply-box-question"
      >
        {questionLine(replyDay)}
      </p>
      <PickChips replyDay={replyDay} partnerName={partnerName} testIdPrefix="note-reply-box" />
    </div>
  );
}
