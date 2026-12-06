/**
 * Keeps the open edit field's state above the thread's rows (DW-724): see
 * `noteEditDraft.ts`. Love Notes wraps the list in it, naming the note whose
 * field is open. The state lives here rather than in Love Notes itself, so a
 * keystroke re-renders the field alone and not the whole thread.
 */
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { NoteEditDraftContext, type NoteEditDraft, type NoteEditDraftPatch } from './noteEditDraft';

/** A field just opened: no words typed yet, no save out, no error. */
const opened = (noteId: string): NoteEditDraft => ({
  noteId,
  draft: null,
  saving: false,
  error: null,
});

export function NoteEditDraftProvider({
  noteId,
  children,
}: {
  /** The note whose field is open, or null when none is */
  noteId: string | null;
  children: ReactNode;
}) {
  const [kept, setKept] = useState<NoteEditDraft | null>(null);
  // A field that closed (or whose note left the thread) takes its state with it
  if (kept !== null && kept.noteId !== noteId) setKept(null);
  const draft = useMemo(
    () => (kept?.noteId === noteId ? kept : noteId !== null ? opened(noteId) : null),
    [kept, noteId]
  );

  const openNoteId = useRef(noteId);
  useLayoutEffect(() => {
    openNoteId.current = noteId;
  }, [noteId]);
  const update = useCallback((forNote: string, patch: NoteEditDraftPatch) => {
    if (forNote !== openNoteId.current) return;
    setKept((state) => ({ ...(state?.noteId === forNote ? state : opened(forNote)), ...patch }));
  }, []);

  const store = useMemo(() => ({ draft, update }), [draft, update]);
  return <NoteEditDraftContext value={store}>{children}</NoteEditDraftContext>;
}
