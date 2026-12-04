/**
 * PartnerConnect's request lists name the other person: their chosen name,
 * else their sign-in email. Both used to read "Unknown User" for every request
 * (see 20260926010000_my_pending_partner_requests.sql).
 *
 * A sent request's row also reads "Pending" with the date it was sent, and has
 * no control to withdraw it; a received one has Accept and Decline.
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartnerRequest } from '../../../api/partnerService';

vi.mock('../../../stores/useAppStore', () => ({ useAppStore: () => state }));

import { PartnerConnect } from '../PartnerConnect';

function request(overrides: Partial<PartnerRequest>): PartnerRequest {
  return {
    id: 'r',
    from_user_id: 'from',
    to_user_id: 'to',
    other_display_name: null,
    other_email: null,
    status: 'pending',
    created_at: '2026-09-26T10:00:00Z',
    ...overrides,
  };
}

function makeState(overrides: Record<string, unknown> = {}) {
  return {
    sentRequests: [] as PartnerRequest[],
    receivedRequests: [] as PartnerRequest[],
    searchResult: null,
    isSearching: false,
    searchUsers: vi.fn(),
    clearSearch: vi.fn(),
    sendPartnerRequest: vi.fn(),
    acceptPartnerRequest: vi.fn(),
    declinePartnerRequest: vi.fn(),
    ...overrides,
  };
}

let state = makeState();

describe('PartnerConnect request lists', () => {
  beforeEach(() => {
    cleanup();
  });

  it('names the other person on each list, by chosen name or else by email', () => {
    state = makeState({
      sentRequests: [
        request({ id: 's1', other_display_name: 'Harper', other_email: 'harper@example.test' }),
        request({ id: 's2', other_email: 'unnamed@example.test' }),
      ],
      receivedRequests: [
        request({ id: 'r1', other_display_name: 'Jessie', other_email: 'jessie@example.test' }),
      ],
    });
    render(<PartnerConnect />);

    const sent = within(screen.getByTestId('sent-requests-list'));
    expect(sent.getByText('Harper')).toBeInTheDocument();
    expect(sent.getByText('unnamed@example.test')).toBeInTheDocument();
    const received = within(screen.getByTestId('received-requests-list'));
    expect(received.getByText('Jessie')).toBeInTheDocument();
    expect(screen.queryByText('Unknown User')).not.toBeInTheDocument();
  });

  it('a sent request reads "Pending" with the date it was sent', () => {
    // Not today's date, so a row that shows today, or no date, fails.
    const sentAt = '2026-09-26T10:00:00Z';
    state = makeState({
      sentRequests: [request({ id: 's1', other_display_name: 'Harper', created_at: sentAt })],
    });
    render(<PartnerConnect />);

    const sent = within(screen.getByTestId('sent-requests-list'));
    expect(sent.getByText('Pending')).toBeInTheDocument();
    // The app writes the date as the device's locale does.
    expect(sent.getByText(`Sent ${new Date(sentAt).toLocaleDateString()}`)).toBeInTheDocument();
  });

  it('a sent request has no control to withdraw it', () => {
    state = makeState({
      sentRequests: [request({ id: 's1', other_display_name: 'Harper' })],
      receivedRequests: [request({ id: 'r1', other_display_name: 'Jessie' })],
    });
    render(<PartnerConnect />);

    // The received row in the same render shows the query sees a row's buttons.
    const received = within(screen.getByTestId('received-requests-list'));
    expect(received.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Accept',
      'Decline',
    ]);
    expect(received.queryAllByRole('link')).toHaveLength(0);
    const sent = within(screen.getByTestId('sent-requests-list'));
    expect(sent.getByText('Harper')).toBeInTheDocument();
    expect(sent.queryAllByRole('button')).toHaveLength(0);
    expect(sent.queryAllByRole('link')).toHaveLength(0);
  });
});
