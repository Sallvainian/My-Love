/**
 * LoveNoteMessage — the edit of a note's words (epic 18, story 1)
 *
 * Press and hold offers Edit only on the person's own stored note with words
 * (never a partner's, an unsent or failed one, a picture with no words or a
 * draw-only row); while editing, the words are a field between Cancel (left)
 * and Save (right), Save disabled while the words are empty, unchanged or over
 * 1,000 characters; Save calls `editNote` and closes on success or a too-late
 * refusal and keeps the field with the reason otherwise; an edited note's
 * caption ends "· Edited" and its accessible names are as before.
 *
 * Only the hold's timers are faked; the hold is fired as pointer events.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NOTE_EDIT_FAILED_MESSAGE,
  NOTE_EDIT_NEEDS_CONNECTION,
  NOTE_EDIT_TOO_LATE_MESSAGE,
  NotesEditError,
} from '../../../stores/slices/notesSlice';
import type { LoveNote } from '../../../types/models';
import { formatFullTimestamp, formatMessageTimestamp } from '../../../utils/dateUtils';
import { LoveNoteMessage } from '../LoveNoteMessage';
import { HOLD_MS } from '../usePressAndHold';

type MotionDivProps = HTMLAttributes<HTMLDivElement> & { children?: ReactNode };

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

vi.mock('../../../services/loveNoteImageService', () => ({
  getSignedImageUrl: vi.fn(async () => ({ url: 'https://storage.example.com/signed.jpg' })),
  downloadLoveNoteImage: vi.fn(async () => {
    throw new Error('no download in this test');
  }),
}));

vi.mock('../../../services/imageCache', () => ({
  readCachedImage: vi.fn(async () => null),
  writeCachedImage: vi.fn(async () => undefined),
}));

const editNote = vi.fn<(noteId: string, content: string) => Promise<void>>();
const storeState = { userId: null as string | null, authSessionVersion: 1, editNote };
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: Object.assign(
    (selector: (state: typeof storeState) => unknown) => selector(storeState),
    { subscribe: () => () => {} }
  ),
}));

const own: LoveNote = {
  id: 'note-1',
  from_user_id: 'user-123',
  to_user_id: 'partner-456',
  content: 'first words',
  created_at: '2026-12-04T10:30:00.000000+00:00',
};

const bubble = () => screen.getByTestId('love-note-bubble');
const field = () => screen.getByTestId('love-note-edit-field') as HTMLTextAreaElement;
const saveButton = () => screen.getByRole('button', { name: 'Save edit' });

/** Press and hold the bubble for HOLD_MS. */
async function holdBubble() {
  fireEvent.pointerDown(bubble(), { pointerType: 'touch', button: 0, clientX: 5, clientY: 5 });
  await act(async () => {
    vi.advanceTimersByTime(HOLD_MS);
  });
  fireEvent.pointerUp(bubble());
}

describe('LoveNoteMessage — editing', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    editNote.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('press and hold', () => {
    it('offers Edit on an own stored note with words, with the note and the bubble box', async () => {
      const onRequestEdit = vi.fn();
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          onRequestEdit={onRequestEdit}
        />
      );

      await holdBubble();

      expect(onRequestEdit).toHaveBeenCalledTimes(1);
      expect(onRequestEdit).toHaveBeenCalledWith(own, expect.any(DOMRect));
    });

    it.each<[string, LoveNote, boolean, { drawOnly?: boolean }?]>([
      ["a partner's note", { ...own, from_user_id: 'partner-456', to_user_id: 'user-123' }, false],
      ['a note still sending', { ...own, id: 'temp-1', tempId: 'temp-1', sending: true }, true],
      ['a note waiting to send', { ...own, id: 'q-1', tempId: 'q-1', queued: true }, true],
      ['a failed note', { ...own, id: 'temp-2', tempId: 'temp-2', error: true }, true],
      ['a picture with no words', { ...own, content: '', image_url: 'user-123/pic.jpg' }, true],
      ['a note whose words are only spaces', { ...own, content: '   ' }, true],
      ["a stand-in's draw-only row", own, true, { drawOnly: true }],
    ])('offers nothing on %s', async (_name, message, isOwnMessage, extra) => {
      const onRequestEdit = vi.fn();
      render(
        <LoveNoteMessage
          message={message}
          isOwnMessage={isOwnMessage}
          senderName="You"
          onRequestEdit={onRequestEdit}
          {...extra}
        />
      );

      await holdBubble();

      expect(onRequestEdit).not.toHaveBeenCalled();
      // No hold handler at all: the browser's own context menu is left alone
      expect(fireEvent.contextMenu(bubble())).toBe(true);
    });

    it('offers Edit on the words of a note with a picture', async () => {
      const onRequestEdit = vi.fn();
      const withPicture = { ...own, image_url: 'user-123/pic.jpg' };
      render(
        <LoveNoteMessage
          message={withPicture}
          isOwnMessage
          senderName="You"
          onRequestEdit={onRequestEdit}
        />
      );

      await holdBubble();

      expect(onRequestEdit).toHaveBeenCalledWith(withPicture, expect.any(DOMRect));
    });
  });

  describe('the field', () => {
    function renderEditing(message: LoveNote = own) {
      const onCloseEdit = vi.fn();
      render(
        <LoveNoteMessage
          message={message}
          isOwnMessage
          senderName="You"
          onRequestEdit={vi.fn()}
          isEditing
          onCloseEdit={onCloseEdit}
        />
      );
      return { onCloseEdit };
    }

    it('holds the words between Cancel on its left and Save on its right', () => {
      renderEditing();

      expect(field()).toHaveValue('first words');
      expect(screen.queryByTestId('love-note-text')).toBeNull();
      const order = [...bubble().querySelectorAll('button, textarea')].map(
        (el) => el.getAttribute('aria-label') ?? el.tagName
      );
      expect(order).toEqual(['Cancel edit', 'Edit note', 'Save edit']);
    });

    it.each([
      ['unchanged', 'first words'],
      ['empty', ''],
      ['only spaces', '    '],
      ['1,001 characters', 'a'.repeat(1001)],
    ])('keeps Save disabled while the words are %s', (_name, words) => {
      renderEditing();

      fireEvent.change(field(), { target: { value: words } });

      expect(saveButton()).toBeDisabled();
    });

    it('enables Save for new words of up to 1,000 characters', () => {
      renderEditing();

      fireEvent.change(field(), { target: { value: 'a'.repeat(1000) } });

      expect(saveButton()).toBeEnabled();
    });

    it('Cancel closes the field and saves nothing', () => {
      const { onCloseEdit } = renderEditing();
      fireEvent.change(field(), { target: { value: 'changed my mind' } });

      fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));

      expect(onCloseEdit).toHaveBeenCalledTimes(1);
      expect(editNote).not.toHaveBeenCalled();
    });

    it('keeps the picture above the field', () => {
      renderEditing({ ...own, image_url: 'user-123/pic.jpg' });

      const picture = screen.getByTestId('love-note-image-loading');
      expect(
        picture.compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING
      ).toBeTruthy();
    });

    it('Save sends the new words and closes once the edit is accepted', async () => {
      editNote.mockResolvedValue(undefined);
      const { onCloseEdit } = renderEditing();
      fireEvent.change(field(), { target: { value: 'new words' } });

      await act(async () => {
        fireEvent.click(saveButton());
      });

      expect(editNote).toHaveBeenCalledWith('note-1', 'new words');
      expect(onCloseEdit).toHaveBeenCalledTimes(1);
    });

    it('closes on a too-late refusal, leaving the reason to the page banner', async () => {
      editNote.mockRejectedValue(new NotesEditError('too-late', NOTE_EDIT_TOO_LATE_MESSAGE));
      const { onCloseEdit } = renderEditing();
      fireEvent.change(field(), { target: { value: 'new words' } });

      await act(async () => {
        fireEvent.click(saveButton());
      });

      expect(onCloseEdit).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it.each([
      [
        'offline',
        new NotesEditError('offline', NOTE_EDIT_NEEDS_CONNECTION),
        NOTE_EDIT_NEEDS_CONNECTION,
      ],
      [
        'a failure',
        new NotesEditError('failed', NOTE_EDIT_FAILED_MESSAGE),
        NOTE_EDIT_FAILED_MESSAGE,
      ],
      ['an unexpected error', new Error('boom'), NOTE_EDIT_FAILED_MESSAGE],
    ])(
      'on %s, keeps the field open with the typed words and shows why',
      async (_name, error, sentence) => {
        editNote.mockRejectedValue(error);
        const { onCloseEdit } = renderEditing();
        fireEvent.change(field(), { target: { value: 'new words' } });

        await act(async () => {
          fireEvent.click(saveButton());
        });

        expect(onCloseEdit).not.toHaveBeenCalled();
        expect(field()).toHaveValue('new words');
        expect(screen.getByRole('alert')).toHaveTextContent(sentence);
        expect(saveButton()).toBeEnabled();
      }
    );
  });

  describe('the caption', () => {
    const time = formatMessageTimestamp(own.created_at);
    const full = formatFullTimestamp(own.created_at);

    it('ends "· Edited" on an edited note', () => {
      render(
        <LoveNoteMessage
          message={{ ...own, edited_at: '2026-12-04T10:35:00.000000+00:00' }}
          isOwnMessage
          senderName="You"
          onRequestRemove={vi.fn()}
        />
      );

      expect(screen.getByTestId('love-note-caption')).toHaveTextContent(`You · ${time} · Edited`);
    });

    it('has no "Edited" on a note never edited', () => {
      render(<LoveNoteMessage message={own} isOwnMessage senderName="You" />);

      expect(screen.getByTestId('love-note-caption')).toHaveTextContent(`You · ${time}`);
      expect(screen.getByTestId('love-note-caption')).not.toHaveTextContent('Edited');
    });

    it("keeps the note's accessible names as they were", () => {
      render(
        <LoveNoteMessage
          message={{ ...own, edited_at: '2026-12-04T10:35:00.000000+00:00' }}
          isOwnMessage
          senderName="You"
          onRequestRemove={vi.fn()}
        />
      );

      expect(screen.getByRole('listitem')).toHaveAttribute(
        'aria-label',
        `Message from You at ${full}`
      );
      expect(screen.getByTestId('note-remove-button')).toHaveAttribute(
        'aria-label',
        `Remove message from You at ${full} from your history`
      );
    });
  });
});
