/**
 * NoteEditField — the open field's words and saving flag outlive its row
 * (DW-724).
 *
 * The thread's list unmounts a row scrolled out of range and mounts it again
 * when it comes back; a partner's note arriving while the thread follows its
 * end can do that to the row being edited. The typed words, the saving flag
 * and the save's error are kept by Love Notes above the rows, so the row drawn
 * again shows the typed words, keeps Save and Cancel disabled while the first
 * save is still out, and shows the reason a save failed while it was away.
 *
 * The real Love Notes, store, rows and field run; the name lookups, the feed
 * and the list are stood in. The list stand-in draws the real rows of the
 * notes the test says are in range, through the props Love Notes gives it, as
 * the list does.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotesEditError, NOTE_EDIT_NEEDS_CONNECTION } from '../../../stores/slices/notesSlice';
import { useAppStore } from '../../../stores/useAppStore';
import type { LoveNote } from '../../../types/models';
import type { MessageListProps } from '../MessageList';
import { settleNameLookups } from './loveNotesTestKit';

const api = vi.hoisted(() => ({
  getOwnDisplayName: vi.fn(),
  getPartnerDisplayName: vi.fn(),
  getUser: vi.fn(),
}));

/** The props Love Notes last gave the list, and the notes the list has in range. */
const list = vi.hoisted(() => ({
  props: null as MessageListProps | null,
  inRange: null as ((note: LoveNote) => boolean) | null,
}));

vi.mock('../../../api/supabaseClient', () => ({
  getOwnDisplayName: api.getOwnDisplayName,
  getPartnerDisplayName: api.getPartnerDisplayName,
}));
vi.mock('../../../api/authService', () => ({ authService: { getUser: api.getUser } }));
vi.mock('../../../hooks/useLoveNotesReadMarker', () => ({ useLoveNotesReadMarker: vi.fn() }));
vi.mock('../../../hooks/useRealtimeMessages', () => ({
  useRealtimeMessages: () => ({ status: 'connected' }),
}));
vi.mock('../MessageList', async () => {
  const { LoveNoteMessage } = await import('../LoveNoteMessage');
  return {
    MessageList: (props: MessageListProps) => {
      list.props = props;
      return (
        <div data-testid="message-list">
          {props.notes
            .filter((note) => list.inRange?.(note) ?? true)
            .map((note) => (
              <LoveNoteMessage
                key={note.id}
                message={note}
                isOwnMessage={note.from_user_id === props.currentUserId}
                senderName="Casey"
                animateEntrance={false}
                onRequestEdit={props.onRequestEdit}
                isEditing={props.editingNoteId === note.id}
                onCloseEdit={props.onCloseEdit}
              />
            ))}
        </div>
      );
    },
  };
});
vi.mock('../MessageInput', () => ({ MessageInput: () => <div data-testid="message-input" /> }));
vi.mock('motion/react', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({
          children,
          initial: _initial,
          animate: _animate,
          transition: _transition,
          ...rest
        }: HTMLAttributes<HTMLDivElement> & {
          children?: ReactNode;
          initial?: unknown;
          animate?: unknown;
          transition?: unknown;
        }) => <div {...rest}>{children}</div>,
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
  useReducedMotion: () => false,
  animate: () => ({ stop: () => {}, then: () => Promise.resolve() }),
}));

const own = (id: string, content: string): LoveNote => ({
  id,
  from_user_id: 'user-a',
  to_user_id: 'user-b',
  content,
  created_at: new Date().toISOString(),
});
const edited = own('note-edited', 'first words');
const arriving: LoveNote = {
  id: 'note-arriving',
  from_user_id: 'user-b',
  to_user_id: 'user-a',
  content: 'a note from the partner',
  created_at: new Date().toISOString(),
};

const fetchNotes = vi.fn(async () => {});
/** The store's edit, answered by the test. */
const editNote = vi.fn<(noteId: string, content: string) => Promise<void>>();

const field = () => screen.getByTestId('love-note-edit-field') as HTMLTextAreaElement;
const saveButton = () => screen.getByRole('button', { name: 'Save edit' });
const cancelButton = () => screen.getByRole('button', { name: 'Cancel edit' });

/** Open the edited note's field from the menu, as a hold and Edit do. */
function openEdit() {
  act(() => {
    list.props!.onRequestEdit!(edited, new DOMRect(0, 0, 120, 40));
  });
  fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
  expect(field()).toHaveValue('first words');
}

/**
 * The partner's note arrives and the list, following it, leaves the edited
 * note out of range: its row unmounts. Then the person scrolls back and the
 * row is drawn again.
 */
function scrollAwayAndBack() {
  list.inRange = (note) => note.id !== edited.id;
  act(() => useAppStore.setState({ notes: [edited, arriving] }));
  expect(screen.queryByTestId('love-note-edit-field')).toBeNull();
  list.inRange = null;
  act(() => useAppStore.setState({ notes: [edited, arriving] }));
  expect(screen.getByTestId('love-note-edit-field')).toBeInTheDocument();
}

describe('NoteEditField — a row drawn again while its field is open', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.props = null;
    list.inRange = null;
    api.getUser.mockResolvedValue({ email: 'someone@example.com' });
    api.getOwnDisplayName.mockResolvedValue('Casey');
    api.getPartnerDisplayName.mockResolvedValue('Jessie');
    useAppStore.setState({
      userId: 'user-a',
      noteThreadPlace: null,
      fetchNotes,
      editNote,
      notes: [edited],
    });
  });
  afterEach(() => {
    cleanup();
    useAppStore.setState({ notes: [] });
  });

  async function renderLoveNotes() {
    const { LoveNotes } = await import('../LoveNotes');
    render(<LoveNotes />);
    await settleNameLookups(api);
  }

  it('shows the typed words, not the stored ones', async () => {
    await renderLoveNotes();
    openEdit();
    fireEvent.change(field(), { target: { value: 'typed words' } });

    scrollAwayAndBack();

    expect(field()).toHaveValue('typed words');
    expect(saveButton()).toBeEnabled();
  });

  it('keeps Save and Cancel disabled while the first save is still out, and closes when it lands', async () => {
    let answer: () => void = () => {};
    editNote.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          answer = resolve;
        })
    );
    await renderLoveNotes();
    openEdit();
    fireEvent.change(field(), { target: { value: 'typed words' } });
    fireEvent.click(saveButton());
    expect(editNote).toHaveBeenCalledWith('note-edited', 'typed words');
    expect(saveButton()).toBeDisabled();

    scrollAwayAndBack();

    // THEN: the save still out keeps both disabled, with the typed words
    expect(field()).toHaveValue('typed words');
    expect(saveButton()).toBeDisabled();
    expect(cancelButton()).toBeDisabled();
    fireEvent.click(saveButton());
    expect(editNote).toHaveBeenCalledTimes(1);

    // AND: once the save lands, the field closes
    await act(async () => answer());
    expect(screen.queryByTestId('love-note-edit-field')).toBeNull();
  });

  it('shows the reason a save failed while the row was away', async () => {
    let refuse: (error: unknown) => void = () => {};
    editNote.mockImplementation(
      () =>
        new Promise<void>((_resolve, reject) => {
          refuse = reject;
        })
    );
    await renderLoveNotes();
    openEdit();
    fireEvent.change(field(), { target: { value: 'typed words' } });
    fireEvent.click(saveButton());

    // WHEN: the row leaves range, and the save fails while it is away
    list.inRange = (note) => note.id !== edited.id;
    act(() => useAppStore.setState({ notes: [edited, arriving] }));
    expect(screen.queryByTestId('love-note-edit-field')).toBeNull();
    await act(async () => refuse(new NotesEditError('offline', NOTE_EDIT_NEEDS_CONNECTION)));
    list.inRange = null;
    act(() => useAppStore.setState({ notes: [edited, arriving] }));

    // THEN: the row drawn again shows the reason, the typed words and Save working again
    expect(screen.getByRole('alert')).toHaveTextContent(NOTE_EDIT_NEEDS_CONNECTION);
    expect(field()).toHaveValue('typed words');
    expect(saveButton()).toBeEnabled();
  });

  it('opens with the stored words again after the field was cancelled', async () => {
    await renderLoveNotes();
    openEdit();
    fireEvent.change(field(), { target: { value: 'typed words' } });
    fireEvent.click(cancelButton());
    expect(screen.queryByTestId('love-note-edit-field')).toBeNull();

    openEdit();

    expect(field()).toHaveValue('first words');
  });
});
