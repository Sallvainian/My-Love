/**
 * NoteReplyBar
 *
 * The bar at the top of the composer (inside MessageInput's measured element, so the
 * update toast's clearance includes it) while a reply to a daily question is being
 * written: the question, both picks (the person's own as "You") and an X that
 * stops replying. It shows from the reveal's "Reply in Love Notes" until a
 * note, text or picture, is sent, the X, or sign-out.
 *
 * The bar can outlive its day (a reply left unsent past midnight), so its
 * heading says "today's question" only while the day is the device's date;
 * on any other day it names the date, as the sent note's box does (DW-576).
 */

import { X } from 'lucide-react';
import { useEffect, useState, type ReactElement } from 'react';
import type { NoteReplyDraft } from '../../types/models';
import { formatReplyDay, questionLine } from '../../services/noteReply';
import { formatDateISO } from '../../utils/dateUtils';
import { PickChips } from './NoteReplyBox';

/**
 * The device's date (`YYYY-MM-DD`), read again at each local midnight and each
 * time the page comes back to the front (a hidden page's timer can run late),
 * so a bar left on screen changes its heading when the day does.
 */
function useDeviceDate(): string {
  const [today, setToday] = useState(() => formatDateISO(new Date()));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const read = () => setToday(formatDateISO(new Date()));
    // A timer that fires a moment early reads the old date and arms again for
    // the rest of the wait.
    const arm = () => {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      timer = setTimeout(() => {
        read();
        arm();
      }, midnight.getTime() - now.getTime());
    };
    arm();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') read();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return today;
}

export function NoteReplyBar({
  draft,
  partnerName,
  onStop,
}: {
  draft: NoteReplyDraft;
  partnerName: string;
  onStop: () => void;
}): ReactElement {
  const today = useDeviceDate();
  const heading =
    draft.day === today
      ? "Replying to today's question"
      : `Replying to the question from ${formatReplyDay(draft.day)}`;

  return (
    <div
      className="flex shrink-0 items-start gap-2 rounded-[16px] bg-card py-2 pr-1 pl-3 outline-1 -outline-offset-1 outline-line"
      data-testid="note-reply-bar"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <p
          className="text-xs leading-4 font-semibold text-fire-ink"
          data-testid="note-reply-bar-heading"
        >
          {heading}
        </p>
        <p
          className="line-clamp-2 text-[15px] leading-5 font-semibold text-ink"
          data-testid="note-reply-bar-question"
        >
          {questionLine(draft)}
        </p>
        <PickChips replyDay={draft} partnerName={partnerName} testIdPrefix="note-reply-bar" />
      </div>
      <button
        type="button"
        onClick={onStop}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-hidden"
        aria-label="Stop replying to the question"
        data-testid="note-reply-stop"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}
