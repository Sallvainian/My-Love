/**
 * Love Notes takes the thread's place kept by a reply's question box once, at
 * mount: it refreshes with `fetchNotes(50, { keepOlder: true })` so the loaded
 * older pages stay, hands the place to MessageList and clears it from the
 * store. Without a kept place the mount fetch is the plain `fetchNotes()`.
 * The real hook and store run; the lookups, the feed and the list are stood in.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode, type HTMLAttributes, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoteThreadPlace } from '../../../stores/slices/notesSlice';
import { useAppStore } from '../../../stores/useAppStore';
import { settleNameLookups } from './loveNotesTestKit';

const api = vi.hoisted(() => ({
  getOwnDisplayName: vi.fn(),
  getPartnerDisplayName: vi.fn(),
  getUser: vi.fn(),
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
vi.mock('../MessageList', () => ({
  MessageList: ({ restoreFrom }: { restoreFrom?: NoteThreadPlace | null }) => (
    <div data-testid="message-list" data-restoring={restoreFrom ? 'yes' : 'no'} />
  ),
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

const PLACE: NoteThreadPlace = {
  offset: 640,
  measurements: [{ key: 'note-1', index: 0, start: 120, end: 200, size: 80, lane: 0 }],
  noteId: 'note-8',
  width: 476,
};

const fetchNotes = vi.fn(async () => {});

async function renderLoveNotes(strict = false) {
  const { LoveNotes } = await import('../LoveNotes');
  const view = render(strict ? <StrictMode><LoveNotes /></StrictMode> : <LoveNotes />);
  await settleNameLookups(api);
  return view;
}

describe('LoveNotes mount with a kept thread place', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getUser.mockResolvedValue({ email: 'someone@example.com' });
    api.getOwnDisplayName.mockResolvedValue('Casey');
    api.getPartnerDisplayName.mockResolvedValue('Jessie');
    useAppStore.setState({ userId: 'user-a', noteThreadPlace: null, fetchNotes });
  });
  afterEach(() => {
    cleanup();
    useAppStore.setState({ noteThreadPlace: null });
  });

  it('refreshes keeping the older pages, restores, and clears the place', async () => {
    useAppStore.setState({ noteThreadPlace: PLACE });

    await renderLoveNotes();

    expect(fetchNotes).toHaveBeenCalledTimes(1);
    expect(fetchNotes).toHaveBeenCalledWith(50, { keepOlder: true });
    expect(screen.getByTestId('message-list')).toHaveAttribute('data-restoring', 'yes');
    expect(useAppStore.getState().noteThreadPlace).toBeNull();
  });

  it('still restores through the double mount StrictMode makes', async () => {
    useAppStore.setState({ noteThreadPlace: PLACE });

    await renderLoveNotes(true);

    expect(fetchNotes).toHaveBeenLastCalledWith(50, { keepOlder: true });
    expect(screen.getByTestId('message-list')).toHaveAttribute('data-restoring', 'yes');
    expect(useAppStore.getState().noteThreadPlace).toBeNull();
  });

  it('without a kept place, the mount fetch is the plain one and nothing restores', async () => {
    await renderLoveNotes();

    expect(fetchNotes).toHaveBeenCalledTimes(1);
    expect(fetchNotes).toHaveBeenCalledWith();
    expect(screen.getByTestId('message-list')).toHaveAttribute('data-restoring', 'no');
  });

  it('a second mount after the first opens at the newest notes', async () => {
    useAppStore.setState({ noteThreadPlace: PLACE });
    const first = await renderLoveNotes();
    first.unmount();
    fetchNotes.mockClear();

    await renderLoveNotes();

    expect(fetchNotes).toHaveBeenCalledWith();
    expect(screen.getByTestId('message-list')).toHaveAttribute('data-restoring', 'no');
  });
});
