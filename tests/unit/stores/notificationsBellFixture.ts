/**
 * Shared by the bell's `notificationsSlice` tests,
 * `notificationsSlice.bell.test.ts` and `notificationsSlice.bell.reads.test.ts`:
 * the accounts, a bell line and the lines built from it, and the local-copy
 * helpers. Each test file keeps its own `vi.mock`s, the hoisted service fakes
 * and its hooks; this module only builds on the modules those mocks replace.
 */
import { vi } from 'vitest';
import { openMyLoveDB } from '../../../src/services/dbSchema';
import { readLocalCopy, readLocalCopyStatus } from '../../../src/services/localCopy';
import type { BellLine } from '../../../src/services/notificationHistoryService';
import {
  BELL_LINES_COPY_KIND,
  BELL_PENDING_READS_COPY_KIND,
} from '../../../src/stores/slices/notificationsSlice';
import { useAppStore } from '../../../src/stores/useAppStore';
import { deferred } from './accountDataFixtures';

export const A = 'USER-A-ID';
export const B = 'USER-B-ID';
export const PARTNER = 'PARTNER-1';
export const OLD_PARTNER = 'PARTNER-0';

export function line(overrides: Partial<BellLine> = {}): BellLine {
  return {
    key: `love_note:${PARTNER}`,
    kind: 'love_note',
    partnerId: PARTNER,
    partnerName: 'Jessie',
    count: 3,
    latestAt: '2026-11-01T10:00:00.000Z',
    isRead: false,
    readAt: null,
    detail: null,
    ...overrides,
  };
}

export const UNREAD = line();
export const READ = line({
  key: 'batch-1',
  count: 2,
  isRead: true,
  readAt: '2026-11-01T09:00:00.000Z',
  latestAt: '2026-11-01T08:00:00.000Z',
});

export function state() {
  return useAppStore.getState();
}

export async function clearCopies(): Promise<void> {
  const db = await openMyLoveDB();
  try {
    await db.clear('local-copies');
  } finally {
    db.close();
  }
}

export const savedLines = (userId: string = A) =>
  readLocalCopy<unknown>(userId, BELL_LINES_COPY_KIND);
export const savedPending = (userId: string = A) =>
  readLocalCopy<unknown>(userId, BELL_PENDING_READS_COPY_KIND);

/** A visit as the pending-reads copy keeps it: its moment, tagged with the partner it was made with. */
export const kept = (at: unknown, partnerId: string | null = PARTNER) => ({
  at,
  partner_id: partnerId,
});
export type KeptCopy = Record<string, { at: string; partner_id: string | null }>;

/** Link the signed-in account to `id`, as a loaded partner answer does. */
export const linkTo = (id: string) =>
  useAppStore.setState({
    partner: { id, email: 'p@example.com', displayName: 'Jessie', linkedSince: null, birthday: null },
    partnerKnown: true,
  });

/** Hold the next local-copy status read open until the returned gate settles. */
export function holdNextCopyRead() {
  const gate = deferred<void>();
  const status = vi.mocked(readLocalCopyStatus);
  const real = status.getMockImplementation()!;
  status.mockImplementationOnce(async (...args) => {
    await gate.promise;
    return real(...args);
  });
  return gate;
}

export const EVENT = line({
  key: 'item-event-1',
  kind: 'event',
  count: 1,
  detail: 'Paris trip',
  latestAt: '2026-11-29T09:00:00.000Z',
});
export const REMINDER = line({
  key: 'item-reminder-1',
  kind: 'date_reminder',
  count: 1,
  detail: 'Tomorrow: Paris trip',
  latestAt: '2026-11-29T09:30:00.000Z',
});
export const REQUEST = line({
  key: 'item-request-1',
  kind: 'partner_request',
  partnerId: 'STRANGER',
  partnerName: 'Casey',
  count: 1,
});
