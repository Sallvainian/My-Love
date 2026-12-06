/**
 * notesSlice: the thread's place (`noteThreadPlace`): the list's scroll offset
 * and measured rows (`takeSnapshot`), the tapped note's id and the list's width
 * at the tap.
 *
 * A reply's question box keeps it; only the Back that returns to Love Notes
 * finds it. A view the person picks (`setView` without `skipHistory`) drops it;
 * opening a view above, a Partner page or a history restore leaves it.
 * Sign-out is covered by signOutClearsAccountState.test.ts.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NoteThreadPlace } from '../../../src/stores/slices/notesSlice';
import { useAppStore } from '../../../src/stores/useAppStore';

vi.mock('../../../src/utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const PLACE: NoteThreadPlace = {
  offset: 640,
  measurements: [{ key: 'note-1', index: 0, start: 120, end: 200, size: 80, lane: 0 }],
  noteId: 'note-8',
  width: 476,
};

const reset = () => {
  window.history.replaceState(null, '', '/');
  useAppStore.setState({
    currentView: 'home',
    partnerPath: '',
    partnerHistoryTarget: null,
    noteThreadPlace: null,
  });
};

describe('notesSlice thread place', () => {
  beforeEach(() => {
    reset();
    window.history.replaceState(null, '', '/notes');
    useAppStore.setState({ currentView: 'notes' });
  });
  afterEach(reset);

  it('starts with no place', () => {
    reset();
    expect(useAppStore.getState().noteThreadPlace).toBeNull();
  });

  it('keeps the place it is given (snapshot, note and width), and forgets it on drop', () => {
    useAppStore.getState().keepNoteThreadPlace(PLACE);
    expect(useAppStore.getState().noteThreadPlace).toBe(PLACE);

    useAppStore.getState().dropNoteThreadPlace();
    expect(useAppStore.getState().noteThreadPlace).toBeNull();
  });

  it('is dropped by a view the person picks', () => {
    useAppStore.getState().keepNoteThreadPlace(PLACE);

    useAppStore.getState().setView('notes');

    expect(useAppStore.getState().noteThreadPlace).toBeNull();
  });

  it('is kept by a history restore (Back)', () => {
    useAppStore.getState().keepNoteThreadPlace(PLACE);

    useAppStore.getState().setView('notes', true);

    expect(useAppStore.getState().noteThreadPlace).toBe(PLACE);
  });

  it('is kept by opening Daily above Love Notes', () => {
    useAppStore.getState().keepNoteThreadPlace(PLACE);

    useAppStore.getState().openViewAbove('daily');

    expect(useAppStore.getState().currentView).toBe('daily');
    expect(useAppStore.getState().noteThreadPlace).toBe(PLACE);
  });

  it('is kept by opening Past questions', () => {
    useAppStore.getState().keepNoteThreadPlace(PLACE);

    useAppStore
      .getState()
      .openPartnerPage('history', { scrollToDay: { dayId: 'day-1', day: '2026-11-05' } });

    expect(useAppStore.getState().partnerPath).toBe('history');
    expect(useAppStore.getState().noteThreadPlace).toBe(PLACE);
  });
});
