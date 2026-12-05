// src/hooks/__tests__/useRealtimeMessages.edits.test.ts
/**
 * useRealtimeMessages — the partner's live edit of a note (epic 18, story 2)
 *
 * The channel the hook already opens binds `note_edited` beside
 * `new_message`. An edit body is parsed (id, words, edited time; every other
 * key stripped) and handed to the store's `applyPartnerEdit` with the partner
 * snapshot the channel holds. A malformed body, or one that arrives while no
 * partner is known, never reaches the store. An edit plays no haptic, calls no
 * `onNewMessage` and adds no note (INV-4). Same mock harness as
 * `useRealtimeMessages.messages.test.ts`.
 */
import type { RealtimeChannel } from '@supabase/supabase-js';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { playHaptic } from '../../utils/haptics';
import { logger } from '../../utils/logger';
import { useRealtimeMessages } from '../useRealtimeMessages';
import { OUTSIDER_ID, PARTNER_ID, USER_ID, validNote } from './realtimeMessagesKit';

const mocks = vi.hoisted(() => ({
  getPartnerId: vi.fn(),
  setAuth: vi.fn(),
  removeChannel: vi.fn(),
  isDisconnecting: vi.fn(),
}));

vi.mock('../../api/supabaseClient', () => ({
  supabase: {
    auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }) },
    channel: vi.fn(),
    removeChannel: vi.fn(async (...args: unknown[]) => mocks.removeChannel(...args)),
    realtime: {
      setAuth: (...args: unknown[]) => mocks.setAuth(...args),
      isDisconnecting: (...args: unknown[]) => mocks.isDisconnecting(...args),
    },
  },
  getPartnerId: (...args: unknown[]) => mocks.getPartnerId(...args),
  resolvePartnerIdForDelivery: (...args: unknown[]) => mocks.getPartnerId(...args),
  resolvePartnerLookupForDelivery: async (...args: unknown[]) => {
    try {
      const partnerId = await mocks.getPartnerId(...args);
      return partnerId ? { status: 'linked', partnerId } : { status: 'unlinked' };
    } catch (error) {
      return { status: 'error', reason: error instanceof Error ? error.message : String(error) };
    }
  },
}));

const mockStoreState: Record<string, unknown> = {
  addNote: vi.fn(),
  applyPartnerEdit: vi.fn(),
  userId: USER_ID,
};

vi.mock('../../stores/useAppStore', () => ({
  useAppStore: vi.fn((selector: (state: Record<string, unknown>) => unknown) =>
    selector(mockStoreState)
  ),
}));

vi.mock('../../utils/haptics', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../utils/haptics')>()),
  playHaptic: vi.fn(),
}));

const NOTE_ID = validNote().id;

/** An edit body as the sender's `editNote` broadcasts it. */
function editBody(overrides: Record<string, unknown> = {}) {
  return {
    edit: {
      id: NOTE_ID,
      content: 'the words, corrected',
      edited_at: '2026-12-04T21:05:00.123456+00:00',
      ...overrides,
    },
  };
}

const applyPartnerEdit = () => mockStoreState.applyPartnerEdit as ReturnType<typeof vi.fn>;
const addNote = () => mockStoreState.addNote as ReturnType<typeof vi.fn>;

/**
 * Mount the hook and hand back both broadcast handlers the channel
 * registered, once the partner snapshot has landed and the channel joined.
 */
async function mount(onNewMessage?: (m: unknown) => void) {
  const { supabase } = await import('../../api/supabaseClient');
  const handlers = new Map<string, (payload: unknown) => void>();
  const mockChannel = {
    on: vi.fn((type: string, options: { event: string }, callback: (p: unknown) => void) => {
      if (type === 'broadcast') handlers.set(options.event, callback);
      return mockChannel;
    }),
    subscribe: vi.fn((callback?: (status: string) => void) => {
      callback?.('SUBSCRIBED');
      return { unsubscribe: vi.fn() };
    }),
  };
  vi.mocked(supabase.channel).mockReturnValue(mockChannel as unknown as RealtimeChannel);

  renderHook(() =>
    useRealtimeMessages(onNewMessage ? { onNewMessage: onNewMessage as never } : {})
  );
  await waitFor(() => expect(mockChannel.subscribe).toHaveBeenCalled());
  await waitFor(() => expect(handlers.get('note_edited')).toBeTypeOf('function'));

  const emit = (event: string, payload: unknown) =>
    act(() => handlers.get(event)!({ type: 'broadcast', event, payload }));
  return { emit, mockChannel };
}

describe('useRealtimeMessages: the partner\'s live edit', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mockStoreState.userId = USER_ID;
    mockStoreState.partner = null;
    mockStoreState.applyPartnerEdit = vi.fn(() => true);
    mockStoreState.addNote = vi.fn();
    mocks.getPartnerId.mockResolvedValue(PARTNER_ID);
    mocks.removeChannel.mockResolvedValue('ok');
    mocks.isDisconnecting.mockReturnValue(false);
    mocks.setAuth.mockResolvedValue(undefined);
  });

  it('binds note_edited on the same channel as new_message: one channel, one topic', async () => {
    const { supabase } = await import('../../api/supabaseClient');
    const { mockChannel } = await mount();

    expect(supabase.channel).toHaveBeenCalledTimes(1);
    expect(supabase.channel).toHaveBeenCalledWith(`love-notes:${USER_ID}`, {
      config: { private: true },
    });
    expect(mockChannel.on).toHaveBeenCalledWith(
      'broadcast',
      { event: 'note_edited' },
      expect.any(Function)
    );
    expect(mockChannel.on).toHaveBeenCalledWith(
      'broadcast',
      { event: 'new_message' },
      expect.any(Function)
    );
  });

  it('hands the parsed edit to applyPartnerEdit with the partner snapshot, and alerts nobody', async () => {
    const onNewMessage = vi.fn();
    const { emit } = await mount(onNewMessage);

    await emit('note_edited', editBody());

    expect(applyPartnerEdit()).toHaveBeenCalledTimes(1);
    expect(applyPartnerEdit()).toHaveBeenCalledWith(editBody().edit, PARTNER_ID);
    expect(playHaptic).not.toHaveBeenCalled();
    expect(onNewMessage).not.toHaveBeenCalled();
    expect(addNote()).not.toHaveBeenCalled();
  });

  it('strips every key beside id, words and edited time before the store sees it', async () => {
    const { emit } = await mount();

    await emit(
      'note_edited',
      editBody({
        from_user_id: OUTSIDER_ID,
        to_user_id: OUTSIDER_ID,
        image_url: `${OUTSIDER_ID}/forged.jpg`,
        created_at: '2020-01-01T00:00:00Z',
        couple_day_id: OUTSIDER_ID,
      })
    );

    expect(applyPartnerEdit()).toHaveBeenCalledWith(editBody().edit, PARTNER_ID);
  });

  it('debug-logs an edit the store cannot apply, and logs no error', async () => {
    const debug = vi.spyOn(logger, 'debug');
    const error = vi.spyOn(console, 'error');
    applyPartnerEdit().mockReturnValue(false);
    const { emit } = await mount();

    await emit('note_edited', editBody());

    expect(debug).toHaveBeenCalledWith(
      '[useRealtimeMessages] Ignored an edit the thread cannot apply:',
      NOTE_ID
    );
    expect(error).not.toHaveBeenCalled();
  });

  it.each([
    ['no id', editBody({ id: undefined })],
    ['an id that is not a uuid', editBody({ id: 'note-1' })],
    ['empty words', editBody({ content: '' })],
    ['words of spaces only', editBody({ content: '   ' })],
    ['1,001 characters', editBody({ content: 'x'.repeat(1001) })],
    ['a bad edited time', editBody({ edited_at: 'yesterday' })],
    ['the edit under another key', { message: editBody().edit }],
    ['a body that is not an object', 'note_edited'],
    ['no body', undefined],
  ])('never hands the store an edit with %s, and does not throw', async (_name, body) => {
    const debug = vi.spyOn(logger, 'debug');
    const { emit } = await mount();

    await emit('note_edited', body);

    // The hook has handled it: only now does "not applied" mean it chose not to
    expect(debug).toHaveBeenCalledWith(
      '[useRealtimeMessages] Dropped an unauthorized or malformed edit'
    );
    expect(applyPartnerEdit()).not.toHaveBeenCalled();
    expect(playHaptic).not.toHaveBeenCalled();
  });

  it('drops an edit while no partner is known', async () => {
    mocks.getPartnerId.mockResolvedValue(null);
    const debug = vi.spyOn(logger, 'debug');
    const { emit } = await mount();
    // The first join's own lookups: before the join, and on its SUBSCRIBED
    await waitFor(() => expect(mocks.getPartnerId).toHaveBeenCalledTimes(2));
    await act(async () => {});

    await emit('note_edited', editBody());

    expect(debug).toHaveBeenCalledWith(
      '[useRealtimeMessages] Dropped an unauthorized or malformed edit'
    );
    expect(applyPartnerEdit()).not.toHaveBeenCalled();
  });

  it('a new note still arrives as before, with its haptic, beside the edit handler', async () => {
    const onNewMessage = vi.fn();
    const { emit } = await mount(onNewMessage);

    await emit('new_message', { message: validNote() });

    expect(addNote()).toHaveBeenCalledWith(validNote());
    expect(playHaptic).toHaveBeenCalledWith([30], 'arrival');
    expect(onNewMessage).toHaveBeenCalledTimes(1);
    expect(applyPartnerEdit()).not.toHaveBeenCalled();
  });
});
