/**
 * The open edit field's state, kept by Love Notes above the thread's rows
 * (DW-724): the typed words, whether a save is out and the reason the last
 * save failed. The list unmounts a row scrolled out of range (a partner's
 * arriving note the thread follows can do that) and mounts it again later, so
 * state kept in the field itself would come back as the note's stored words
 * with no save out: the typed words lost, and Save working again while the
 * first save is still out.
 *
 * One field is open at a time, so the state names its note; an update for
 * another note (a save that answers after its field closed and another opened)
 * changes nothing. Without a provider (a row drawn on its own) the field keeps
 * its state itself.
 */
import { createContext } from 'react';

export interface NoteEditDraft {
  /** The note whose field is open */
  noteId: string;
  /** The words in the field; null until the field first shows, which sets the note's words */
  draft: string | null;
  /** A save is out */
  saving: boolean;
  /** Why the last save failed, shown under the bubble */
  error: string | null;
}

export type NoteEditDraftPatch = Partial<Omit<NoteEditDraft, 'noteId'>>;

export interface NoteEditDraftStore {
  /** The open field's state, or null when no field is open */
  draft: NoteEditDraft | null;
  /** Change the state of `noteId`'s field; nothing when another note's field is open */
  update: (noteId: string, patch: NoteEditDraftPatch) => void;
}

export const NoteEditDraftContext = createContext<NoteEditDraftStore | null>(null);
