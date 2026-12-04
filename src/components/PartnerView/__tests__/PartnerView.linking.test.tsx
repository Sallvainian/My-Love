/**
 * PartnerView on the real store, for two things a mocked store cannot see:
 *   - offline with nothing saved, the tab hands its own offline state to the
 *     load-error card (the offline sentence, no "Try again"), never the Connect
 *     screen, and asks the server nothing;
 *   - Decline, online, takes the request off Received Requests, because the
 *     store reads the pending requests again after the service's decline, and
 *     leaves every other request listed.
 */
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartnerRequest } from '../../../api/partnerService';

const getPartner = vi.fn();
const declinePartnerRequest = vi.fn();
/** What the server holds as pending; the fake's pending read answers from it. */
const pending: { sent: PartnerRequest[]; received: PartnerRequest[] } = { sent: [], received: [] };

vi.mock('../../../api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
}));
vi.mock('../../../api/partnerService', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../api/partnerService')>()),
  partnerService: {
    getPartner: () => getPartner(),
    getPendingRequests: async () => ({ sent: [...pending.sent], received: [...pending.received] }),
    declinePartnerRequest: (id: string) => declinePartnerRequest(id),
  },
}));
vi.mock('../../../hooks/usePartnerStreakListener', () => ({
  usePartnerStreakListener: vi.fn(),
}));
// Call-through spies on the sign-out deletes and cancel, so signIn can wait for them.
vi.mock('../../../services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/localCopy')>();
  return { ...actual, deleteAccountCopies: vi.fn(actual.deleteAccountCopies) };
});
vi.mock('../../../services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});
vi.mock('../../../services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { cancelDateReminders } from '../../../services/dateReminders';
import { deleteAccountImages } from '../../../services/imageCache';
import { deleteAccountCopies, readLocalCopy } from '../../../services/localCopy';
import { moodService } from '../../../services/moodService';
import { PARTNER_COPY_KIND } from '../../../stores/slices/partnerSlice';
import { useAppStore } from '../../../stores/useAppStore';
import { accountDeletesSettled, deferred } from '../../../../tests/unit/stores/accountDataFixtures';
import {
  A as USER,
  B as SENDER,
  clearCopies,
} from '../../../../tests/unit/stores/dateRemindersAtLaunchFixture';
import { setOnline } from '../../../../tests/unit/stores/navigatorFixtures';
import { PartnerView } from '../PartnerView';

const REQUEST_ID = '00000000-0000-4000-8000-0000000000d1';
const OTHER_REQUEST_ID = '00000000-0000-4000-8000-0000000000d2';
const RECEIVED: PartnerRequest = {
  id: REQUEST_ID,
  from_user_id: SENDER,
  to_user_id: USER,
  other_display_name: 'Jessie',
  other_email: 'jessie@example.test',
  status: 'pending',
  created_at: '2026-09-26T10:00:00Z',
};
const OTHER_RECEIVED: PartnerRequest = {
  ...RECEIVED,
  id: OTHER_REQUEST_ID,
  from_user_id: 'USER-C-ID',
  other_display_name: 'Harper',
  other_email: 'harper@example.test',
};

const store = () => useAppStore.getState();

/**
 * Signs `USER` in on a device that is online or not. The store takes its own
 * online state from the browser at sign-out, so the browser is set first.
 * Signing out an account starts its deletes without waiting for them: they are
 * waited for here, so none is still running when the tab loads or the file ends.
 */
async function signIn(online: boolean) {
  setOnline(online);
  store().clearAuth();
  await accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );
  store().setAuthUser(USER);
}

/**
 * The mount load shows its answer before it saves the copy: wait for the save,
 * so it cannot land after a test's clean-up and leave a saved "unlinked" answer
 * for the offline test.
 */
async function partnerAnswerSaved() {
  await vi.waitFor(async () => {
    expect(await readLocalCopy(USER, PARTNER_COPY_KIND)).toEqual({ status: 'unlinked' });
  });
}

describe('PartnerView: linking on the real store', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    vi.spyOn(moodService, 'deleteSyncedForUser');
    setOnline(true);
    pending.sent = [];
    pending.received = [];
    await clearCopies();
    getPartner.mockResolvedValue({ status: 'unlinked' });
    window.history.replaceState(null, '', '/partner');
  });

  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await clearCopies();
    window.history.replaceState(null, '', '/');
  });

  it('offline with nothing saved: the load-error card says so, with no Try again', async () => {
    await signIn(false);
    render(<PartnerView />);

    const card = within(await screen.findByTestId('partner-load-error'));
    expect(card.getByText("Couldn't load your partner")).toBeInTheDocument();
    expect(card.getByText("You're offline. Connect to load your partner.")).toBeInTheDocument();
    expect(screen.queryByTestId('partner-load-retry')).not.toBeInTheDocument();
    expect(screen.queryByTestId('partner-search-card')).not.toBeInTheDocument();
    expect(getPartner).not.toHaveBeenCalled();
  });

  it('Decline, online: the request leaves Received Requests and no error line shows', async () => {
    // The server's pending read stops listing a request once it is declined.
    const declined = deferred<void>();
    declinePartnerRequest.mockImplementation(async (id: string) => {
      await declined.promise;
      pending.received = pending.received.filter((request) => request.id !== id);
    });
    pending.received = [RECEIVED];
    await signIn(true);
    const user = userEvent.setup();
    render(<PartnerView />);

    const list = await screen.findByTestId('received-requests-list');
    expect(within(list).getByText('Jessie')).toBeInTheDocument();
    await partnerAnswerSaved();

    await user.click(screen.getByTestId(`decline-request-${REQUEST_ID}`));
    await waitFor(() => expect(declinePartnerRequest).toHaveBeenCalledTimes(1));
    expect(declinePartnerRequest).toHaveBeenCalledWith(REQUEST_ID);

    // The decline answers inside `act`, which returns only once everything the
    // answer set off has been drawn: the lists read again, and whatever the
    // tap's handler shows when the store's decline settles.
    await act(async () => {
      declined.settle();
    });

    await waitFor(() => {
      expect(screen.queryByTestId('received-requests-list')).not.toBeInTheDocument();
    });
    expect(screen.queryByTestId('partner-connection-error')).not.toBeInTheDocument();
    expect(screen.getByTestId('partner-search-card')).toBeInTheDocument();
  });

  it('Decline, online: only the declined request leaves; another one stays listed', async () => {
    declinePartnerRequest.mockImplementation(async (id: string) => {
      pending.received = pending.received.filter((request) => request.id !== id);
    });
    pending.received = [RECEIVED, OTHER_RECEIVED];
    await signIn(true);
    const user = userEvent.setup();
    render(<PartnerView />);

    const list = within(await screen.findByTestId('received-requests-list'));
    expect(list.getByText('Jessie')).toBeInTheDocument();
    expect(list.getByText('Harper')).toBeInTheDocument();
    await partnerAnswerSaved();

    await user.click(screen.getByTestId(`decline-request-${REQUEST_ID}`));
    await waitFor(() => expect(declinePartnerRequest).toHaveBeenCalledTimes(1));
    expect(declinePartnerRequest).toHaveBeenCalledWith(REQUEST_ID);

    await waitFor(() => {
      expect(screen.queryByTestId(`decline-request-${REQUEST_ID}`)).not.toBeInTheDocument();
    });
    const after = within(screen.getByTestId('received-requests-list'));
    expect(after.queryByText('Jessie')).not.toBeInTheDocument();
    expect(after.getByText('Harper')).toBeInTheDocument();
    expect(screen.getByTestId(`accept-request-${OTHER_REQUEST_ID}`)).toBeInTheDocument();
    expect(screen.getByTestId(`decline-request-${OTHER_REQUEST_ID}`)).toBeInTheDocument();
  });
});
