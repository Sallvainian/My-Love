/**
 * LoveNotes — a close of the edit field names its note (PR #595
 * retrospective, finding R2).
 *
 * A save still out when its note leaves the thread answers later; by then the
 * person may have opened another note's field. That late close names the note
 * it was for, and Love Notes ignores it, so the other field stays open with
 * its words; a close naming the open field still closes it and starts its
 * narrowing from the given width.
 *
 * The real Love Notes, store and menu run; the name lookups, the feed and the
 * list are stood in. The list stand-in holds and closes notes through the
 * props Love Notes gives it, as the rows do.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LoveNote } from '../../../types/models';
import { useAppStore } from '../../../stores/useAppStore';
import type { MessageListProps } from '../MessageList';
import { settleNameLookups } from './loveNotesTestKit';

const api = vi.hoisted(() => ({
  getOwnDisplayName: vi.fn(),
  getPartnerDisplayName: vi.fn(),
  getUser: vi.fn(),
}));

/** The props Love Notes last gave the list. */
const list = vi.hoisted(() => ({ props: null as MessageListProps | null }));

vi.mock('../../../api/supabaseClient', () => ({
  getOwnDisplayName: api.getOwnDisplayName,
  getPartnerDisplayName: api.getPartnerDisplayName,
}));
vi.mock('../../../api/authService', () => ({ authService: { getUser: api.getUser } }));
vi.mock('../../../hooks/useLoveNotesReadMarker', () => ({ useLoveNotesReadMarker: vi.fn() }));
vi.mock('../../../hooks/useRealtimeMessages', () => ({
  useRealtimeMessages: () => ({ status: 'connected' }),
}));
vi.mock('../MessageList', () => ({
  MessageList: (props: MessageListProps) => {
    list.props = props;
    return (
      <div data-testid="message-list" data-editing={props.editingNoteId ?? 'none'}>
        {props.notes.map((note) => (
          <button
            key={note.id}
            type="button"
            onClick={() => props.onRequestEdit?.(note, new DOMRect(0, 0, 120, 40))}
          >
            {`hold ${note.id}`}
          </button>
        ))}
      </div>
    );
  },
}));
vi.mock('../MessageInput', () => ({ MessageInput: () => <div data-testid="message-input" /> }));
vi.mock('motion/react', () => ({
  motion: new Proxy(
    {},
    {
      get:
        () =>
        ({ children, ...rest }: HTMLAttributes<HTMLDivElement> & { children?: ReactNode }) => (
          <div {...rest}>{children}</div>
        ),
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

const own = (id: string): LoveNote => ({
  id,
  from_user_id: 'user-a',
  to_user_id: 'user-b',
  content: `words of ${id}`,
  created_at: new Date().toISOString(),
});
const noteA = own('note-a');
const noteB = own('note-b');

const fetchNotes = vi.fn(async () => {});

const editingNote = () => screen.getByTestId('message-list').getAttribute('data-editing');

/** Hold the note in the list stand-in and choose Edit in the menu that opens. */
function openEdit(id: string) {
  fireEvent.click(screen.getByRole('button', { name: `hold ${id}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
  expect(editingNote()).toBe(id);
}

describe('LoveNotes — closing an edit field', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    list.props = null;
    api.getUser.mockResolvedValue({ email: 'someone@example.com' });
    api.getOwnDisplayName.mockResolvedValue('Casey');
    api.getPartnerDisplayName.mockResolvedValue('Jessie');
    useAppStore.setState({
      userId: 'user-a',
      noteThreadPlace: null,
      fetchNotes,
      notes: [noteA, noteB],
    });
  });
  afterEach(() => {
    cleanup();
    useAppStore.setState({ notes: [] });
  });

  it("ignores a late close from a note that left the thread, keeping another note's field open", async () => {
    const { LoveNotes } = await import('../LoveNotes');
    render(<LoveNotes />);
    await settleNameLookups(api);

    // GIVEN: note A's field is open, then A leaves the thread (its save still out)
    openEdit('note-a');
    act(() => useAppStore.setState({ notes: [noteB] }));
    expect(editingNote()).toBe('none');
    // AND: note B's field is opened
    openEdit('note-b');

    // WHEN: A's save answers and its field asks to close
    act(() => list.props!.onCloseEdit!('note-a', 300));

    // THEN: B's field stays open, with no narrowing started for anything
    expect(editingNote()).toBe('note-b');
    expect(list.props!.shrinkFrom).toBeNull();

    // AND (positive control): B's own close closes it and narrows from its width
    act(() => list.props!.onCloseEdit!('note-b', 280));
    expect(editingNote()).toBe('none');
    expect(list.props!.shrinkFrom).toEqual({ noteId: 'note-b', width: 280 });
  });
});
