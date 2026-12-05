/**
 * Supabase Data Models
 *
 * TypeScript interfaces for Supabase database records.
 * Re-exports types from service modules for convenience.
 *
 * @module types/models
 */

// Love Notes types (Story 2.1)

/** What a person picked on a daily question: the first or the second answer. */
export type NoteReplyChoice = 'this' | 'that';

/**
 * The daily-question day a love note replies to, as the reader sees it: the
 * day's date (`YYYY-MM-DD`), the question and both picks, the reader's own
 * first. Read through `get_daily_day_by_id`, or built from Daily's snapshot for
 * a reply being written; the note stores only the day's id (AD-14).
 */
export interface NoteReplyDay {
  day: string;
  question: { this: string; that: string };
  myChoice: NoteReplyChoice;
  partnerChoice: NoteReplyChoice;
}

/** A reply being written: the day's id and what the box shows while the note is queued. */
export interface NoteReplyDraft extends NoteReplyDay {
  dayId: string;
}

/**
 * LoveNote interface - represents a message in the Love Notes chat
 *
 * Maps to the `love_notes` Supabase table (Story 2.0)
 */
export interface LoveNote {
  id: string;
  from_user_id: string;
  to_user_id: string;
  content: string;
  created_at: string;
  // Image attachment (nullable - text-only messages have no image)
  image_url?: string | null;
  // When the sender wrote it, from their clock; null/absent when unknown. The
  // bubble shows it in place of created_at when a queued note was delivered
  // late. Display only: ordering and pagination use created_at.
  written_at?: string | null;
  // The daily-question day this note replies to, or null / absent for an
  // ordinary note (AD-14).
  couple_day_id?: string | null;
  // Server time of the last accepted edit of the words (`edit_love_note`), or
  // null / absent for a note never edited. Shows "Edited" in the caption.
  edited_at?: string | null;
  // Client-side only: the question box's content for `couple_day_id`, from the
  // reader's side. undefined = not read yet; null = the server gives the
  // reader no such day, so the note shows as an ordinary one.
  replyDay?: NoteReplyDay | null;
  // Client-side only fields for optimistic updates
  sending?: boolean;
  error?: boolean;
  tempId?: string; // For optimistic messages before server ID
  // Client-side only: the note is in the per-account send queue
  // (services/noteQueue.ts) and not yet confirmed by the server.
  queued?: boolean;
  // Image upload state (client-side only)
  imageUploading?: boolean;
  // Cached image data for retry flows (avoids re-compression)
  imageBlob?: Blob;
  imagePreviewUrl?: string;
}

/**
 * MessageValidationResult interface - Result of message validation
 * (Story 2.2)
 */
export interface MessageValidationResult {
  valid: boolean;
  error?: string;
}
