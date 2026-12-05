import { createContext } from 'react';

/**
 * Keeps the thread's place before a row leaves Love Notes. MessageList provides
 * it around the list, so a question box inside a row can ask for the place to
 * be kept without the note's props carrying it; the box passes its note's id.
 * No provider: nothing to keep.
 */
export const KeepThreadPlaceContext = createContext<((noteId: string) => void) | null>(null);
