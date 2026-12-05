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
 * The widening animation, the caret and the keyboard are story 18.3's.
 */
import { Check, X } from 'lucide-react';
import {
  useEffect,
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

export interface NoteEditFieldProps {
  message: LoveNote;
  /** The words the bubble shows (sanitized): the field's start, and "unchanged" */
  words: string;
  /** The note's picture block, drawn above the field unchanged */
  picture: ReactNode;
  /** Close the field: after cancel, an accepted save or a too-late refusal */
  onClose: () => void;
}

export function NoteEditField({
  message,
  words,
  picture,
  onClose,
}: NoteEditFieldProps): ReactElement {
  const editNote = useAppStore((state) => state.editNote);
  const [draft, setDraft] = useState(words);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fieldRef = useRef<HTMLTextAreaElement>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  // Grow the field with its words, as the composer does
  useEffect(() => {
    const field = fieldRef.current;
    if (field) {
      field.style.height = 'auto';
      field.style.height = `${field.scrollHeight}px`;
    }
  }, [draft]);

  const next = sanitizeMessageContent(draft);
  const canSave =
    !saving && next.trim().length > 0 && next !== words && next.length <= MAX_MESSAGE_LENGTH;

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await editNote(message.id, next);
      onClose();
    } catch (thrown) {
      if (thrown instanceof NotesEditError && thrown.kind === 'too-late') {
        // The page banner says why; the note shows its old words
        onClose();
        return;
      }
      if (mounted.current) {
        setError(thrown instanceof NotesEditError ? thrown.message : NOTE_EDIT_FAILED_MESSAGE);
      }
    } finally {
      if (mounted.current) setSaving(false);
    }
  };

  return (
    <>
      <div
        data-testid="love-note-bubble"
        data-editing="true"
        className="w-full overflow-hidden rounded-[20px] rounded-br-md bg-fill text-white"
      >
        {picture}
        <div className="flex items-end gap-2 p-1.5">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cancel edit"
            data-testid="love-note-edit-cancel"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white/25 text-white transition-opacity hover:opacity-90 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={20} aria-hidden="true" />
          </button>
          <textarea
            ref={fieldRef}
            value={draft}
            onChange={(event: ChangeEvent<HTMLTextAreaElement>) => setDraft(event.target.value)}
            aria-label="Edit note"
            data-testid="love-note-edit-field"
            rows={1}
            className="max-h-50 min-h-11 min-w-0 flex-1 resize-none overflow-y-auto rounded-[22px] bg-card px-4 py-2.75 text-base leading-5.5 text-ink focus:ring-2 focus:ring-white focus:outline-hidden"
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
