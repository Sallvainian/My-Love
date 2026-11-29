/**
 * NoteReplyBar
 *
 * The bar at the top of the composer (inside MessageInput's measured element, so the
 * update toast's clearance includes it) while a reply to a daily question is being
 * written: the question, both picks (the person's own as "You") and an X that
 * stops replying. It shows from the reveal's "Reply in Love Notes" until a
 * note, text or picture, is sent, the X, or sign-out.
 */

import { X } from 'lucide-react';
import type { ReactElement } from 'react';
import type { NoteReplyDraft } from '../../types/models';
import { questionLine } from '../../services/noteReply';
import { PickChips } from './NoteReplyBox';

export function NoteReplyBar({
  draft,
  partnerName,
  onStop,
}: {
  draft: NoteReplyDraft;
  partnerName: string;
  onStop: () => void;
}): ReactElement {
  return (
    <div
      className="flex shrink-0 items-start gap-2 rounded-[16px] bg-card py-2 pr-1 pl-3 outline-1 -outline-offset-1 outline-line"
      data-testid="note-reply-bar"
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
        <p className="text-xs leading-4 font-semibold text-fire-ink">Replying to today&apos;s question</p>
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
