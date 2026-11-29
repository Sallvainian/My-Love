/**
 * useBellVisitReads (story 12.2, R3): a visit to Photos, Partner or Daily reads
 * the bell's lines of the kinds that place answers, while the view is current
 * and the page visible: on entering it, on a return to visible, on `online`,
 * and when a new unread line key of those kinds appears. Other kinds, and every
 * date line, stay unread, and Home reads nothing. Story 12.4: Partner's Past
 * questions page (`partnerPath` `history`) also reads `daily_late_answer`, and
 * Partner's top page does not.
 */
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BellLine, NotificationKind } from '../../services/notificationHistoryService';
import { useAppStore } from '../../stores/useAppStore';
import { useBellVisitReads } from '../useBellVisitReads';

const markBellKindRead = vi.fn((_kind: NotificationKind) => Promise.resolve());

function line(kind: NotificationKind, key: string, isRead = false): BellLine {
  return {
    key,
    kind,
    partnerId: 'PARTNER',
    partnerName: 'Jessie',
    count: 1,
    latestAt: '2026-11-29T10:00:00.000Z',
    isRead,
    readAt: isRead ? '2026-11-29T11:00:00.000Z' : null,
    detail: null,
  };
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
}

function fireVisibilityChange(state: 'visible' | 'hidden') {
  setVisibility(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

const kindsRead = () => markBellKindRead.mock.calls.map(([kind]) => kind);

beforeEach(() => {
  vi.clearAllMocks();
  setVisibility('visible');
  useAppStore.setState({
    userId: 'USER-A',
    currentView: 'home',
    partnerPath: '',
    bellLines: [],
    markBellKindRead,
  });
});

afterEach(() => {
  Reflect.deleteProperty(document, 'visibilityState');
});

describe('useBellVisitReads', () => {
  it.each([
    ['photos', ['photo']],
    ['partner', ['partner_request', 'partner_accept']],
    ['daily', ['daily_nudge', 'daily_both_answered']],
  ] as const)('on entering %s reads %j', (view, kinds) => {
    useAppStore.setState({ currentView: view });

    renderHook(() => useBellVisitReads());

    expect(kindsRead()).toEqual(kinds);
  });

  it('reads the late-answer kind with the partner kinds on Past questions', () => {
    useAppStore.setState({ currentView: 'partner', partnerPath: 'history' });

    renderHook(() => useBellVisitReads());

    expect(kindsRead()).toEqual(['partner_request', 'partner_accept', 'daily_late_answer']);
  });

  it('reads no late-answer line on Partner\'s top page', () => {
    useAppStore.setState({ currentView: 'partner', partnerPath: '' });

    renderHook(() => useBellVisitReads());

    expect(kindsRead()).toEqual(['partner_request', 'partner_accept']);
    expect(kindsRead()).not.toContain('daily_late_answer');
  });

  it('reads the late-answer kind when Partner\'s top page opens Past questions, and again for a new line there', () => {
    useAppStore.setState({ currentView: 'partner', partnerPath: '' });
    renderHook(() => useBellVisitReads());
    expect(markBellKindRead).toHaveBeenCalledTimes(2);

    act(() => useAppStore.setState({ partnerPath: 'history' }));
    expect(kindsRead().slice(2)).toEqual(['partner_request', 'partner_accept', 'daily_late_answer']);

    act(() => useAppStore.setState({ bellLines: [line('daily_late_answer', 'late-1')] }));
    expect(kindsRead().slice(5)).toEqual(['partner_request', 'partner_accept', 'daily_late_answer']);
  });

  it('never reads the late-answer kind from another view', () => {
    for (const view of ['home', 'photos', 'daily'] as const) {
      useAppStore.setState({ currentView: view, partnerPath: 'history' });
      renderHook(() => useBellVisitReads()).unmount();
    }

    expect(kindsRead()).not.toContain('daily_late_answer');
  });

  it.each(['home', 'mood', 'notes', 'settings'] as const)('reads nothing on %s', (view) => {
    useAppStore.setState({ currentView: view });

    renderHook(() => useBellVisitReads());
    act(() => fireVisibilityChange('visible'));
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(markBellKindRead).not.toHaveBeenCalled();
  });

  it('never reads a date kind, whichever view is current', () => {
    for (const view of ['home', 'photos', 'partner', 'daily'] as const) {
      useAppStore.setState({ currentView: view });
      renderHook(() => useBellVisitReads()).unmount();
    }

    expect(kindsRead()).not.toContain('event');
    expect(kindsRead()).not.toContain('anniversary');
    expect(kindsRead()).not.toContain('date_reminder');
    expect(kindsRead()).not.toContain('love_note');
  });

  it('reads when the view changes to one of the three, once per entry', () => {
    const hook = renderHook(() => useBellVisitReads());
    expect(markBellKindRead).not.toHaveBeenCalled();

    act(() => useAppStore.setState({ currentView: 'photos' }));
    expect(kindsRead()).toEqual(['photo']);

    act(() => useAppStore.setState({ currentView: 'daily' }));
    expect(kindsRead()).toEqual(['photo', 'daily_nudge', 'daily_both_answered']);

    act(() => useAppStore.setState({ currentView: 'home' }));
    expect(markBellKindRead).toHaveBeenCalledTimes(3);
    hook.unmount();
  });

  it('does not read on entering while the page is hidden, then reads on the return', () => {
    setVisibility('hidden');
    useAppStore.setState({ currentView: 'photos' });
    renderHook(() => useBellVisitReads());
    expect(markBellKindRead).not.toHaveBeenCalled();

    act(() => fireVisibilityChange('visible'));

    expect(kindsRead()).toEqual(['photo']);
  });

  it('does not read on going to the background', () => {
    useAppStore.setState({ currentView: 'photos' });
    renderHook(() => useBellVisitReads());
    markBellKindRead.mockClear();

    act(() => fireVisibilityChange('hidden'));

    expect(markBellKindRead).not.toHaveBeenCalled();
  });

  it('reads again when the connection returns', () => {
    useAppStore.setState({ currentView: 'partner' });
    renderHook(() => useBellVisitReads());
    markBellKindRead.mockClear();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(kindsRead()).toEqual(['partner_request', 'partner_accept']);
  });

  it('reads when a new unread line of those kinds arrives, and not for one it has seen or for other kinds', () => {
    useAppStore.setState({ currentView: 'photos', bellLines: [line('photo', 'photo:PARTNER')] });
    renderHook(() => useBellVisitReads());
    // Entering covered the line that was there.
    expect(markBellKindRead).toHaveBeenCalledTimes(1);
    markBellKindRead.mockClear();

    // A line of another kind arrives: nothing for Photos to read.
    act(() => useAppStore.setState({ bellLines: [line('photo', 'photo:PARTNER'), line('event', 'e1')] }));
    expect(markBellKindRead).not.toHaveBeenCalled();

    // The photo line is read (the server answered): nothing to read.
    act(() => useAppStore.setState({ bellLines: [line('photo', 'b1', true), line('event', 'e1')] }));
    expect(markBellKindRead).not.toHaveBeenCalled();

    // A new unread photo line appears while the view is open.
    act(() =>
      useAppStore.setState({
        bellLines: [line('photo', 'photo:PARTNER'), line('photo', 'b1', true), line('event', 'e1')],
      })
    );
    expect(kindsRead()).toEqual(['photo']);
  });

  it('does not read for an arrival while the page is hidden', () => {
    useAppStore.setState({ currentView: 'daily' });
    renderHook(() => useBellVisitReads());
    markBellKindRead.mockClear();

    setVisibility('hidden');
    act(() => useAppStore.setState({ bellLines: [line('daily_nudge', 'n1')] }));

    expect(markBellKindRead).not.toHaveBeenCalled();
  });

  it('reads nothing while signed out', () => {
    useAppStore.setState({ currentView: 'photos', userId: null });

    renderHook(() => useBellVisitReads());

    expect(markBellKindRead).not.toHaveBeenCalled();
  });

  it('lets go of its listeners on unmount', () => {
    useAppStore.setState({ currentView: 'photos' });
    const hook = renderHook(() => useBellVisitReads());
    hook.unmount();
    markBellKindRead.mockClear();

    act(() => fireVisibilityChange('visible'));
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    expect(markBellKindRead).not.toHaveBeenCalled();
  });
});
