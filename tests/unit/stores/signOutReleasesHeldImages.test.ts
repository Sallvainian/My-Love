/**
 * Sign-out and an account switch release the love-note pictures held in memory
 * (`services/heldImages.ts`): one blob URL per account and storage path, kept for
 * the session. They are the outgoing account's pictures, so they are revoked and
 * forgotten with the rest of its state (`discardAccountState`). Split from
 * `signOutClearsAccountState.test.ts`, which is at the 1,000-line limit.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
}));

import { useAppStore } from '../../../src/stores/useAppStore';
import { heldImageUrl, holdImage, releaseAllImages } from '../../../src/services/heldImages';

const USER = 'USER-A-ID';

describe('sign-out releases the held love-note pictures', () => {
  let create: ReturnType<typeof vi.spyOn>;
  let revoke: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    localStorage.clear();
    useAppStore.setState({
      userId: USER,
      userEmail: 'a@example.com',
      isAuthenticated: true,
    } as unknown as Parameters<typeof useAppStore.setState>[0]);
    revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    create = vi.spyOn(URL, 'createObjectURL');
  });

  afterEach(() => {
    releaseAllImages();
    create.mockRestore();
    revoke.mockRestore();
  });

  it('revokes and forgets every held picture on sign-out', () => {
    create
      .mockReturnValueOnce('blob:http://localhost/HELD-A')
      .mockReturnValueOnce('blob:http://localhost/HELD-B');
    holdImage(USER, 'folder/a.jpg', new Blob(['a']));
    holdImage(USER, 'folder/b.jpg', new Blob(['b']));
    expect(heldImageUrl(USER, 'folder/a.jpg')).toBe('blob:http://localhost/HELD-A');

    useAppStore.getState().clearAuth();

    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/HELD-A');
    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/HELD-B');
    expect(heldImageUrl(USER, 'folder/a.jpg')).toBeNull();
    expect(heldImageUrl(USER, 'folder/b.jpg')).toBeNull();
  });

  it('revokes the held pictures on a direct account switch too', () => {
    create.mockReturnValueOnce('blob:http://localhost/HELD-SWITCH');
    holdImage(USER, 'folder/a.jpg', new Blob(['a']));

    useAppStore.getState().setAuthUser('USER-B-ID', 'b@example.com');

    expect(revoke).toHaveBeenCalledWith('blob:http://localhost/HELD-SWITCH');
    expect(heldImageUrl(USER, 'folder/a.jpg')).toBeNull();
  });
});
