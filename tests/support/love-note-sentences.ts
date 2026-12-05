/**
 * The sentences Love Notes shows when a note cannot be sent, typed once for the
 * tests that check them, so a change of wording is made here and no file keeps
 * its own copy. They are typed, not read from the app, so a test still checks
 * the words a person reads. Vitest and Playwright specs both import it, so it
 * has no imports of its own.
 */

/**
 * The banner when the server gave no answer (`CONNECTION_FAILED_MESSAGE` in
 * `src/api/errorHandlers.ts`): a partner lookup that got none, on a thread
 * load and on a send.
 */
export const SERVER_UNREACHABLE = "Couldn't reach the server. Check your connection and try again.";

/**
 * The banner for a send or a Retry that failed for a reason with no sentence
 * of its own (`NOTE_SEND_FAILED_MESSAGE` in `src/stores/slices/notesSlice.ts`).
 */
export const SEND_FAILED = "Couldn't send your note. Try again.";

/**
 * The banner for a note the database refused (`NOTE_REFUSED_MESSAGE` in
 * `src/stores/slices/notesSlice.ts`).
 */
export const NOTE_REFUSED = "Something went wrong and this note couldn't be sent.";

/**
 * The banner for a note whose picture is still over the upload function's
 * size limit after the shrink (`NOTE_PICTURE_TOO_LARGE` in
 * `src/stores/slices/notesSlice.ts`).
 */
export const PICTURE_TOO_LARGE = 'This picture is too large to send. Choose a smaller one.';

/**
 * The banner for an account with no partner (`PARTNER_NOT_CONFIGURED` in
 * `src/stores/slices/notesSlice.ts`): a thread load, a send or a Retry whose
 * partner read answered that there is none.
 */
export const NO_PARTNER = 'Partner not configured';

/**
 * The banner for a text note refused because the device is offline and no
 * partner is loaded (`NOTES_SEND_NEEDS_CONNECTION` in
 * `src/stores/slices/notesSlice.ts`).
 */
export const TEXT_NOTE_NEEDS_CONNECTION = 'You are offline. Love notes need a connection to send.';

/**
 * The composer's own message, under the text box, for a send that failed with
 * its note in the thread (`MessageInput.tsx`).
 */
export const COMPOSER_MESSAGE = 'Failed to send. Try again.';
