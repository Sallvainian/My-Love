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
 * Story 3: the field takes focus with the caret after its last character;
 * opened from the menu it widens from the held bubble's width, and the bubble
 * narrows from the field's width when it closes (or fades in under Reduce
 * Motion), told to the caller once started; Cancel gives the field's width; a
 * bubble that offers Edit keeps the system's text selection and callout off
 * while its 15 minutes run, and no other bubble does.
 *
 * Only the hold's timers (and, for the 15 minutes, the clock) are faked; the
 * hold is fired as pointer events. Motion's `animate` is a stand-in whose run
 * a test ends by hand.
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

/** Reduce Motion as the test sets it, and the runs `animate` was asked for. */
const motionState = vi.hoisted(() => ({
  reduce: false,
  runs: [] as { from: number; to: number; finish: () => void; stop: () => void }[],
}));

vi.mock('motion/react', () => ({
  motion: {
    div: ({ children, ...props }: MotionDivProps) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useReducedMotion: () => motionState.reduce,
  animate: (from: number, to: number) => {
    let done: (() => void) | undefined;
    const run = { from, to, finish: () => done?.(), stop: vi.fn() };
    motionState.runs.push(run);
    return {
      stop: run.stop,
      then: (onDone: () => void) => {
        done = onDone;
        return Promise.resolve();
      },
    };
  },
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
    motionState.reduce = false;
    motionState.runs = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('press and hold', () => {
    it('offers Edit on an own stored note with words, with the note, the bubble box and the bubble', async () => {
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
      expect(onRequestEdit).toHaveBeenCalledWith(own, expect.any(DOMRect), bubble());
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

      expect(onRequestEdit).toHaveBeenCalledWith(withPicture, expect.any(DOMRect), bubble());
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
  describe("the field's focus and motion", () => {
    /** The edit field's bubble reports `width` as its box's width. */
    function fieldBubbleWidth(width: number) {
      const real = HTMLElement.prototype.getBoundingClientRect;
      function measured(this: HTMLElement) {
        if (this.dataset.testid === 'love-note-bubble') return new DOMRect(0, 0, width, 56);
        return real.call(this);
      }
      return vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(measured);
    }

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('focuses the field with the caret after the last character', () => {
      render(<LoveNoteMessage message={own} isOwnMessage senderName="You" isEditing />);

      expect(document.activeElement).toBe(field());
      expect(field().selectionStart).toBe('first words'.length);
      expect(field().selectionEnd).toBe('first words'.length);
    });

    it('opened from the menu, widens from the held bubble to its own width and says so once started', () => {
      fieldBubbleWidth(358);
      const onWidened = vi.fn();
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          isEditing
          editFromWidth={120}
          onWidened={onWidened}
        />
      );

      expect(motionState.runs).toHaveLength(1);
      expect(motionState.runs[0]).toMatchObject({ from: 120, to: 358 });
      expect(bubble()).toHaveAttribute('data-animating', 'true');
      expect(bubble().style.width).toBe('120px');
      expect(onWidened).toHaveBeenCalledWith('note-1');

      act(() => motionState.runs[0].finish());
      expect(bubble()).not.toHaveAttribute('data-animating');
      expect(bubble().getAttribute('style') ?? '').toBe('');
    });

    it('drawn again with no start (its row remounted), shows at its width at once', () => {
      render(<LoveNoteMessage message={own} isOwnMessage senderName="You" isEditing />);

      expect(motionState.runs).toHaveLength(0);
      expect(bubble()).not.toHaveAttribute('data-animating');
    });

    it('under Reduce Motion, fades in at its width', () => {
      motionState.reduce = true;
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          isEditing
          editFromWidth={120}
        />
      );

      expect(motionState.runs[0]).toMatchObject({ from: 0, to: 1 });
      expect(bubble().style.opacity).toBe('0');
      expect(bubble().style.width).toBe('');
    });

    it("Cancel gives the field's width, where the bubble narrows from", () => {
      fieldBubbleWidth(358);
      const onCloseEdit = vi.fn();
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          isEditing
          onCloseEdit={onCloseEdit}
        />
      );

      fireEvent.click(screen.getByRole('button', { name: 'Cancel edit' }));

      expect(onCloseEdit).toHaveBeenCalledWith('note-1', 358);
    });

    it("an accepted save gives the field's width, where the bubble narrows from", async () => {
      fieldBubbleWidth(358);
      editNote.mockResolvedValue(undefined);
      const onCloseEdit = vi.fn();
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          isEditing
          onCloseEdit={onCloseEdit}
        />
      );
      fireEvent.change(field(), { target: { value: 'new words' } });

      await act(async () => {
        fireEvent.click(saveButton());
      });

      expect(onCloseEdit).toHaveBeenCalledTimes(1);
      expect(onCloseEdit).toHaveBeenCalledWith('note-1', 358);
    });

    it('a save answered after the field left the screen gives no width', async () => {
      let accept!: () => void;
      editNote.mockReturnValue(new Promise<void>((resolve) => (accept = resolve)));
      const onCloseEdit = vi.fn();
      const { unmount } = render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          isEditing
          onCloseEdit={onCloseEdit}
        />
      );
      fireEvent.change(field(), { target: { value: 'new words' } });
      fireEvent.click(saveButton());
      expect(editNote).toHaveBeenCalledWith('note-1', 'new words');

      // The row unmounts (scrolled out of range) while the save is out
      unmount();
      await act(async () => {
        accept();
      });

      expect(onCloseEdit).toHaveBeenCalledTimes(1);
      // Naming its own note, so a field opened meanwhile on another note stays open
      expect(onCloseEdit).toHaveBeenCalledWith('note-1', undefined);
    });

    it('closed, narrows from the field width to its own and says so once started', () => {
      fieldBubbleWidth(150);
      const onWidened = vi.fn();
      render(
        <LoveNoteMessage
          message={own}
          isOwnMessage
          senderName="You"
          shrinkFrom={358}
          onWidened={onWidened}
        />
      );

      expect(motionState.runs[0]).toMatchObject({ from: 358, to: 150 });
      expect(bubble()).toHaveAttribute('data-animating', 'true');
      expect(bubble().style.maxWidth).toBe('none');
      expect(onWidened).toHaveBeenCalledWith('note-1');

      act(() => motionState.runs[0].finish());
      expect(bubble().getAttribute('style') ?? '').toBe('');
    });

    it('leaves every other bubble with no style and no animation', () => {
      render(<LoveNoteMessage message={own} isOwnMessage senderName="You" />);

      expect(motionState.runs).toHaveLength(0);
      expect(bubble()).not.toHaveAttribute('style');
      expect(bubble()).not.toHaveAttribute('data-animating');
    });
  });

  describe("the system's text selection", () => {
    const storedAt = Date.parse(own.created_at);
    const SELECTION_OFF = ['select-none', '[-webkit-touch-callout:none]'];

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    });

    it('is kept off a bubble that offers Edit while its 15 minutes run, and comes back after', () => {
      vi.setSystemTime(storedAt + 15 * 60_000 - 1000);
      render(
        <LoveNoteMessage message={own} isOwnMessage senderName="You" onRequestEdit={vi.fn()} />
      );
      expect(bubble()).toHaveClass(...SELECTION_OFF);

      act(() => {
        vi.advanceTimersByTime(1001);
      });

      expect(bubble()).not.toHaveClass('select-none');
      expect(bubble()).not.toHaveClass('[-webkit-touch-callout:none]');
    });

    it('is left alone on a note past its 15 minutes', () => {
      vi.setSystemTime(storedAt + 16 * 60_000);
      render(
        <LoveNoteMessage message={own} isOwnMessage senderName="You" onRequestEdit={vi.fn()} />
      );

      expect(bubble()).not.toHaveClass('select-none');
    });

    it.each<[string, LoveNote, boolean]>([
      ["a partner's note", { ...own, from_user_id: 'partner-456', to_user_id: 'user-123' }, false],
      ['a note still sending', { ...own, id: 'temp-1', tempId: 'temp-1', sending: true }, true],
      ['a failed note', { ...own, id: 'temp-2', tempId: 'temp-2', error: true }, true],
      ['a picture with no words', { ...own, content: '', image_url: 'user-123/pic.jpg' }, true],
    ])('is left alone on %s', (_name, message, isOwnMessage) => {
      vi.setSystemTime(storedAt + 60_000);
      render(
        <LoveNoteMessage
          message={message}
          isOwnMessage={isOwnMessage}
          senderName="You"
          onRequestEdit={vi.fn()}
        />
      );

      expect(bubble()).not.toHaveClass('select-none');
      expect(bubble()).not.toHaveClass('[-webkit-touch-callout:none]');
    });
  });
});
