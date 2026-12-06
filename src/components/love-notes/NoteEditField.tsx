/**
 * NoteEditField: the words of a note being edited, inside its bubble (epic
 * 18, story 1).
 *
 * Replaces the note's bubble while its edit is open: the bubble takes the
 * row's whole width, the picture (if any) stays above, and the words become a
 * text field between a round cancel button (left) and a round save button
 * (right), both 44 px. Save is disabled while the words are empty, unchanged
 * or over 1,000 characters, and while a save is out. Saving is server first
 * (`editNote`): the field stays open with the typed words until the server
 * answers. Accepted, or refused as too late (the page banner says why), the
 * field closes; offline or any other failure keeps it open with the reason
 * under the bubble.
 *
 * Story 3: opened from the menu (`fromWidth`, the held bubble's width), the
 * bubble widens from that width to the row's (`playBubbleResize`), or fades in
 * under Reduce Motion; the field takes focus with the caret after the last
 * character, without the browser scrolling the thread (MessageList keeps the
 * note in view through its list's `scrollToIndex`). `onClose` is given the bubble's width as it
 * closes, the start of the bubble's narrowing back. The field's height is
 * read at the bubble's full width, so it does not change while the bubble
 * widens.
 *
 * DW-724: the typed words, the saving flag and the error are kept by Love
 * Notes (`NoteEditDraftContext`), not here, so a row the list unmounts and
 * mounts again while the field is open shows the typed words, and a save still
 * out keeps Save disabled.
 */
import { useReducedMotion } from 'motion/react';
import { Check, X } from 'lucide-react';
import {
  useContext,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { NOTE_EDIT_FAILED_MESSAGE, NotesEditError } from '../../stores/slices/notesSlice';
import { useAppStore } from '../../stores/useAppStore';
import type { LoveNote } from '../../types/models';
import { MAX_MESSAGE_LENGTH, sanitizeMessageContent } from '../../utils/messageValidation';
import { playBubbleResize } from './bubbleMotion';
import { NoteEditDraftContext, type NoteEditDraftPatch } from './noteEditDraft';

export interface NoteEditFieldProps {
  message: LoveNote;
  /** The words the bubble shows (sanitized): the field's start, and "unchanged" */
  words: string;
  /** The note's picture block, drawn above the field unchanged */
  picture: ReactNode;
  /**
   * Close the field: after cancel, an accepted save or a too-late refusal.
   * Given the bubble's width as it closes, where the bubble's narrowing starts;
   * none when the field is no longer on screen (its row unmounted while a save
   * was out), so the bubble shows at its width with no narrowing.
   */
  onClose: (fromWidth?: number) => void;
  /**
   * The held bubble's width when the field was opened from the menu: the
   * bubble widens from it. Absent for a field drawn again (its row remounted),
   * which shows at its full width at once. Read when the field mounts.
   */
  fromWidth?: number;
  /** Told once the widening (or the fade) has started, so the start is not played again */
  onWidened?: () => void;
}

export function NoteEditField({
  message,
  words,
  picture,
  onClose,
  fromWidth,
  onWidened,
}: NoteEditFieldProps): ReactElement {
  const editNote = useAppStore((state) => state.editNote);
  // The field's state, kept by Love Notes when it provides it, so it outlives
  // this row; else kept here, as for a row drawn on its own
  const draftStore = useContext(NoteEditDraftContext);
  const kept = draftStore?.draft?.noteId === message.id ? draftStore.draft : null;
  const [local, setLocal] = useState<NoteEditDraftPatch>({ draft: words });
  const state = kept ?? local;
  const draft = state.draft ?? words;
  const saving = state.saving ?? false;
  const error = state.error ?? null;
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion() ?? false;
  // Where the widening starts, as the field mounted: a later change of the
  // prop (LoveNotes clears it once the widening starts) does not restart it
  const [widenFrom] = useState(fromWidth);
  // Set once the widening has run to its end: never played again
  const widened = useRef(false);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Kept by Love Notes: written there whether or not this row is still on
  // screen, for the row drawn again to show. Kept here: written only while
  // this row is mounted.
  const update = (patch: NoteEditDraftPatch) => {
    if (kept && draftStore) {
      draftStore.update(message.id, patch);
    } else if (mounted.current) {
      setLocal((state) => ({ ...state, ...patch }));
    }
  };

  // The words the field opened with, kept once it first shows, so they stay
  // the field's start when its row is drawn again
  const keepOpeningWords = useEffectEvent(() => {
    if (kept && kept.draft === null) draftStore?.update(message.id, { draft: words });
  });
  useLayoutEffect(() => {
    keepOpeningWords();
  }, []);

  // Grow the field with its words, as the composer does. Read at the bubble's
  // full width: while it widens, its width is set aside for the reading, so
  // the field's height is its final one from the first frame. Before paint,
  // and before the widening below sets its first width.
  useLayoutEffect(() => {
    const field = fieldRef.current;
    const bubble = bubbleRef.current;
    if (!field || !bubble) return;
    const width = bubble.style.width;
    const maxWidth = bubble.style.maxWidth;
    bubble.style.removeProperty('width');
    bubble.style.removeProperty('max-width');
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
    bubble.style.width = width;
    bubble.style.maxWidth = maxWidth;
  }, [draft]);

  const tellWidened = useEffectEvent(() => onWidened?.());

  // On mount: the caret after the last character, the field focused without
  // the browser scrolling the thread, and the widening (or the fade) played
  useLayoutEffect(() => {
    const field = fieldRef.current;
    const bubble = bubbleRef.current;
    if (!field || !bubble) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
    if (widenFrom === undefined || widened.current) return;
    const stop = playBubbleResize(bubble, widenFrom, reduceMotion, () => {
      widened.current = true;
    });
    tellWidened();
    return stop;
  }, [widenFrom, reduceMotion]);

  /** The bubble's width now, if it is still on screen: the start of its narrowing back */
  const close = () => onClose(bubbleRef.current?.getBoundingClientRect().width);

  const next = sanitizeMessageContent(draft);
  const canSave =
    !saving && next.trim().length > 0 && next !== words && next.length <= MAX_MESSAGE_LENGTH;

  const save = async () => {
    if (!canSave) return;
    update({ saving: true, error: null });
    try {
      await editNote(message.id, next);
      close();
    } catch (thrown) {
      if (thrown instanceof NotesEditError && thrown.kind === 'too-late') {
        // The page banner says why; the note shows its old words
        close();
        return;
      }
      update({
        error: thrown instanceof NotesEditError ? thrown.message : NOTE_EDIT_FAILED_MESSAGE,
      });
    } finally {
      update({ saving: false });
    }
  };

  return (
    <>
      <div
        ref={bubbleRef}
        data-testid="love-note-bubble"
        data-editing="true"
        className="group w-full overflow-hidden rounded-[20px] rounded-br-md bg-fill text-white"
      >
        {picture}
        <div className="flex items-end gap-2 p-1.5">
          <button
            type="button"
            onClick={close}
            disabled={saving}
            aria-label="Cancel edit"
            data-testid="love-note-edit-cancel"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white transition-opacity hover:opacity-90 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
          {/* No scroll bar while the bubble widens: its words wrap tighter
              than the height read at full width holds */}
          <textarea
            ref={fieldRef}
            value={draft}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) =>
              update({ draft: event.target.value })
            }
            aria-label="Edit note"
            data-testid="love-note-edit-field"
            rows={1}
            className="max-h-50 min-h-11 min-w-0 flex-1 resize-none overflow-y-auto rounded-[22px] bg-card px-4 py-2.75 text-base leading-5.5 text-ink group-data-[animating=true]:overflow-y-hidden focus:ring-2 focus:ring-white focus:outline-hidden"
          />
          <button
            type="button"
            onClick={() => void save()}
            disabled={!canSave}
            aria-label="Save edit"
            data-testid="love-note-edit-save"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-accent transition-opacity hover:opacity-90 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:bg-white/30 disabled:text-white/80"
          >
            <Check size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      {error && (
        <p
          role="alert"
          data-testid="love-note-edit-error"
          className="mt-1 px-1 text-xs text-danger"
        >
          {error}
        </p>
      )}
    </>
  );
}
