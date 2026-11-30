/**
 * Which partner name Love Notes hands the composer for the reply bar (the bar
 * itself lives in MessageInput's measured element, tested in MessageInput.test.tsx):
 * the server's name, or offline the one the store holds. `useLoveNotes` and the
 * store are mocked, as in LoveNotes.realtimeStatus.test.tsx.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
vi.mock('../../../hooks/useLoveNotes', () => ({
  useLoveNotes: () => ({
    notes: [],
    isLoading: false,
    error: null,
    hasMore: false,
    fetchOlderNotes: vi.fn(),
    clearError: vi.fn(),
    retryFailedMessage: vi.fn(),
    realtimeStatus: 'connected',
  }),
}));

const storeState = {
  userId: 'user-a',
  removeNote: vi.fn(),
  noteThreadPlace: null,
  dropNoteThreadPlace: vi.fn(),
  partner: null as { displayName: string } | null,
};
vi.mock('../../../stores/useAppStore', () => ({
  useAppStore: (selector: (state: typeof storeState) => unknown) => selector(storeState),
}));

vi.mock('../MessageList', () => ({ MessageList: () => <div data-testid="message-list" /> }));
vi.mock('../MessageInput', () => ({
  MessageInput: ({ replyPartnerName }: { replyPartnerName?: string }) => (
    <div data-testid="message-input" data-reply-partner={replyPartnerName} />
  ),
}));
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

async function renderLoveNotes() {
  const { LoveNotes } = await import('../LoveNotes');
  const view = render(<LoveNotes />);
  await settleNameLookups(api);
  return view;
}

describe('LoveNotes reply partner name', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeState.partner = null;
    api.getUser.mockResolvedValue({ email: 'someone@example.com' });
    api.getOwnDisplayName.mockResolvedValue(null);
    api.getPartnerDisplayName.mockResolvedValue('Jessie');
  });

  afterEach(cleanup);

  it('hands the composer the name the server gave', async () => {
    await renderLoveNotes();

    await waitFor(() =>
      expect(screen.getByTestId('message-input')).toHaveAttribute('data-reply-partner', 'Jessie')
    );
  });

  it('offline, when the server gives no name, hands it the partner the store knows', async () => {
    storeState.partner = { displayName: 'Casey' };
    api.getPartnerDisplayName.mockResolvedValue(null);
    await renderLoveNotes();

    expect(screen.getByTestId('message-input')).toHaveAttribute('data-reply-partner', 'Casey');
  });

  it('with no name anywhere, hands it "Partner"', async () => {
    api.getPartnerDisplayName.mockResolvedValue(null);
    await renderLoveNotes();

    expect(screen.getByTestId('message-input')).toHaveAttribute('data-reply-partner', 'Partner');
  });
});
