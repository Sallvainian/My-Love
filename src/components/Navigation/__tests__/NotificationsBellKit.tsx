/**
 * Shared by the NotificationsBell tests (`NotificationsBell.test.tsx`,
 * `NotificationsBell.kinds.test.tsx` and `NotificationsBell.pinned.test.tsx`):
 * finding the bell and its list, rendering it, the visibility switch, the store
 * actions the bell calls, and a bell line. Each test file keeps its own
 * `vi.mock`s, the hoisted update-status stub and its hooks; this module only
 * builds on the modules those mocks replace.
 */
import { act, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import type { BellLine } from '../../../services/notificationHistoryService';
import type { ViewType } from '../../../stores/slices/navigationSlice';
import { useAppStore } from '../../../stores/useAppStore';
import { NotificationsBell } from '../NotificationsBell';

export const bell = () => screen.getByRole('button', { name: 'Notifications' });
export const list = () => screen.queryByTestId('notifications-list');

export function renderBell(currentView: ViewType = 'home') {
  return render(<NotificationsBell currentView={currentView} />);
}

export function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}

export const markBellKindRead = vi.fn(() => Promise.resolve());
export const markBellLineRead = vi.fn(() => Promise.resolve());
export const setView = vi.fn();
export const openPartnerPage = vi.fn();
export const loadDailyHistory = vi.fn(() => Promise.resolve());

export const PARTNER = 'partner-1';

export function bellLine(overrides: Partial<BellLine> = {}): BellLine {
  return {
    key: 'love_note:partner-1',
    kind: 'love_note',
    partnerId: PARTNER,
    partnerName: 'Jessie',
    count: 1,
    latestAt: '2026-11-29T10:00:00.000Z',
    isRead: false,
    readAt: null,
    detail: null,
    ...overrides,
  };
}

export function showLines(lines: BellLine[]) {
  act(() => useAppStore.setState({ bellLines: lines }));
}
