/**
 * NoteReplyBox
 *
 * The question box on a love note that replies to a daily-question day: the
 * day's date, the question, and both picks named from the reader's side
 * ("You: Coffee · Jessie: Tea"). With the day's id it is a button: today's day
 * opens Daily on top of Love Notes, any earlier day opens the Past questions
 * page scrolled to its row; either is a pushed entry, so Back returns Love
 * Notes with this note where it was (the thread's place is kept first).
 * While the note's own edit field is open the button is disabled and looks
 * the same: a tap would leave the thread, drop the words being typed, and keep
 * a place measured with the wider field for Back to restore.
 *
 * `PickChips` is shared with the reply bar above the composer.
 */

import { useContext, type ReactElement } from 'react';
import { formatReplyDay, pickText, questionLine } from '../../services/noteReply';
import { useAppStore } from '../../stores/useAppStore';
import type { NoteReplyDay } from '../../types/models';
import { formatDateISO } from '../../utils/dateUtils';
import { KeepThreadPlaceContext } from './threadPlace';

/**
 * The reader's own pick, then the partner's. Each chip truncates, so the row
 * keeps a fixed height whatever the picks say.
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

const BOX_CLASSES =
  'mb-1.5 flex w-[78%] flex-col gap-1 rounded-[16px] bg-card p-3 outline-1 -outline-offset-1 outline-line';

export function NoteReplyBox({
  replyDay,
  partnerName,
  dayId,
  noteId,
  disabled = false,
}: {
  replyDay: NoteReplyDay;
  partnerName: string;
  /** The day's id (`couple_day_id`); with it the box opens that day's reveal. */
  dayId?: string | null;
  /** The id of the note the box is on, kept with the thread's place for Back. */
  noteId: string;
  /** The note's edit field is open: a tap does nothing. */
  disabled?: boolean;
}): ReactElement {
  const openViewAbove = useAppStore((state) => state.openViewAbove);
  const openPartnerPage = useAppStore((state) => state.openPartnerPage);
  const keepThreadPlace = useContext(KeepThreadPlaceContext);

  const content = (
    <>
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
    </>
  );

  if (!dayId) {
    return (
      <div className={BOX_CLASSES} data-testid="note-reply-box">
        {content}
      </div>
    );
  }

  const open = () => {
    // Back lands on Love Notes again; keep where the thread was, and this note, for it.
    keepThreadPlace?.(noteId);
    // The day Daily shows is the device's date; any other day is in Past questions.
    if (replyDay.day === formatDateISO(new Date())) {
      openViewAbove('daily');
      return;
    }
    openPartnerPage('history', { scrollToDay: { dayId, day: replyDay.day } });
  };

  return (
    <button
      type="button"
      onClick={open}
      disabled={disabled}
      aria-label={`Open the daily question of ${formatReplyDay(replyDay.day)}`}
      className={`${BOX_CLASSES} cursor-pointer text-left disabled:cursor-default focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-hidden`}
      data-testid="note-reply-box"
    >
      {content}
    </button>
  );
}
