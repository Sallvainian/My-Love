/**
 * Settings > Dates > the one-field Date pages: an event's and an anniversary's
 * (`EventPages`, `AnniversaryPages`), which keep Save off for an emptied date,
 * and Together since's (`DatePages`), whose save the store refuses with its own
 * sentence when the account has no partner.
 *
 * The real store and the real Settings stack are mounted. The loaders and the
 * event and anniversary writes are stubs; `setRelationshipStart` is the store's
 * own action, so the sentence on screen is the one it throws, and the partner
 * lookup it asks (`lookupPartnerId`) is the mocked answer. Every fixture date
 * is a literal: no case reads the clock. Capacitor is mocked off.
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const capacitor = vi.hoisted(() => ({
  isNativePlatform: vi.fn(() => false),
  isPluginAvailable: vi.fn((_name: string) => false),
}));
const backend = vi.hoisted(() => ({
  fetchOwnProfile: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: capacitor,
  registerPlugin: () => ({}),
}));
vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    getPending: vi.fn(() => Promise.resolve({ notifications: [] })),
    cancel: vi.fn(() => Promise.resolve()),
  },
}));
vi.mock('@capacitor/push-notifications', () => ({ PushNotifications: {} }));
vi.mock('../../../api/supabaseClient', () => ({
  lookupPartnerId: vi.fn(),
  SEED_FALLBACK_NAME: 'Unknown',
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn(), rpc: vi.fn() },
  getPartnerId: vi.fn(),
}));
vi.mock('../../../services/profileService', () => ({
  profileService: { fetchOwnProfile: backend.fetchOwnProfile, saveBirthday: vi.fn() },
}));
vi.mock('../../../api/authService', () => ({ authService: { signOut: vi.fn() } }));
vi.mock('../../../utils/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { setOnline } from '../../../../tests/unit/stores/accountDataFixtures';
import { lookupPartnerId } from '../../../api/supabaseClient';
import { coupleSettingsService } from '../../../services/coupleSettingsService';
import { ALL_PUSH_PREFERENCES_ON } from '../../../services/pushPreferencesService';
import { useAppStore } from '../../../stores/useAppStore';
import { LINKED, PARTNER, makeEvent, renderAt } from './settingsPageKit';
import { onPopState } from './settingsStackKit';

/** The kit's linked couple with a start set, so Together since opens its own page first. */
const LINKED_SINCE: typeof LINKED = {
  ...LINKED,
  relationshipStart: new Date(2022, 1, 3, 12, 0).toISOString(),
};

const original = {
  loadEvents: useAppStore.getState().loadEvents,
  loadEvent: useAppStore.getState().loadEvent,
  loadMoreEvents: useAppStore.getState().loadMoreEvents,
  editEvent: useAppStore.getState().editEvent,
  loadAnniversariesFromServer: useAppStore.getState().loadAnniversariesFromServer,
  updateAnniversary: useAppStore.getState().updateAnniversary,
  loadCountdownMarks: useAppStore.getState().loadCountdownMarks,
  loadPushPreferences: useAppStore.getState().loadPushPreferences,
};

const editEvent = vi.fn();
const updateAnniversary = vi.fn();

let accountCounter = 0;

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const saveButton = () => screen.getByTestId('settings-field-save');

/** The Dates list as a fresh load, then a tap on each row in turn, ending on a Date page. */
async function openDatePage(rows: string[]) {
  const user = userEvent.setup();
  renderAt('dates');
  await heading('Dates');
  for (const row of rows) await user.click(await screen.findByTestId(row));
  await heading('Date');
  return user;
}

describe('Settings > Dates > the one-field Date pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    capacitor.isNativePlatform.mockReturnValue(false);
    capacitor.isPluginAvailable.mockReturnValue(false);
    backend.fetchOwnProfile.mockResolvedValue({ displayName: 'Casey', birthday: null });
    setOnline(true);
    accountCounter += 1;
    const userId = `user-self-${accountCounter}`;
    useAppStore.setState({
      userId,
      authSessionVersion: accountCounter,
      currentView: 'settings',
      settingsPath: '',
      // A day long past: the Dates list shows it whatever today is.
      events: [makeEvent({ userId, date: new Date(2021, 2, 4) })],
      eventsIsLoading: false,
      eventsIsLoadingMore: false,
      eventsPagination: null,
      loadEvents: vi.fn().mockResolvedValue({ status: 'success' }),
      loadEvent: vi.fn().mockResolvedValue({ status: 'success' }),
      loadMoreEvents: vi.fn().mockResolvedValue({ status: 'success' }),
      editEvent,
      loadAnniversariesFromServer: vi.fn().mockResolvedValue(true),
      updateAnniversary,
      loadCountdownMarks: vi.fn().mockResolvedValue(undefined),
      loadPushPreferences: vi.fn().mockResolvedValue(undefined),
      syncStatus: { ...useAppStore.getState().syncStatus, isOnline: true },
      coupleSettings: LINKED_SINCE,
      partner: PARTNER,
      partnerKnown: true,
      partnerLoadError: false,
      ownProfile: { displayName: 'Casey', birthday: null },
      remindersOff: [],
      pushPreferences: { ...ALL_PUSH_PREFERENCES_ON },
      settings: {
        relationship: {
          anniversaries: [{ id: 1, serverId: 'srv-1', label: 'First date', date: '2022-04-04' }],
        },
      },
    });
    window.addEventListener('popstate', onPopState);
  });

  afterEach(() => {
    cleanup();
    window.removeEventListener('popstate', onPopState);
    setOnline(true);
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
    useAppStore.setState({
      ...original,
      userId: null,
      ownProfile: null,
      currentView: 'home',
      settingsPath: '',
      partner: null,
      partnerKnown: false,
      coupleSettings: null,
      remindersOff: null,
      pushPreferences: null,
      events: [],
      settings: null,
    });
  });

  it.each([
    {
      kind: 'an event',
      rows: ['settings-dates-event-event-1', 'settings-event-date'],
      fieldId: 'settings-event-date-field',
      saved: '2021-03-04',
      other: '2021-03-05',
      path: '/settings/dates/event/event-1/date',
      write: editEvent,
    },
    {
      kind: 'an anniversary',
      rows: ['settings-dates-anniversary-srv-1', 'settings-anniversary-date'],
      fieldId: 'settings-anniversary-date-field',
      saved: '2022-04-04',
      other: '2022-04-05',
      path: '/settings/dates/anniversary/srv-1/date',
      write: updateAnniversary,
    },
  ])(
    "keeps Save off on $kind's Date page once the date is emptied, and sends no write",
    async ({ rows, fieldId, saved, other, path, write }) => {
      await openDatePage(rows);
      const field = screen.getByTestId(fieldId);

      expect(field).toHaveValue(saved);
      expect(saveButton()).toBeDisabled();
      // Another date turns Save on, so the page is following the field.
      fireEvent.change(field, { target: { value: other } });
      expect(saveButton()).toBeEnabled();
      fireEvent.change(field, { target: { value: '' } });
      expect(field).toHaveValue('');
      expect(saveButton()).toBeDisabled();

      // Enter in the field asks for the same save as the button, and gets none.
      fireEvent.submit(field.closest('form')!);

      expect(write).not.toHaveBeenCalled();
      expect(saveButton()).toBeDisabled();
      expect(window.location.pathname).toBe(path);
    }
  );

  it("shows the store's whole sentence when Together since is saved with no partner, keeps the field and sends no save", async () => {
    // The device still holds the couple as linked; the server says the partner is gone.
    vi.mocked(lookupPartnerId).mockResolvedValue({ status: 'unlinked' });
    const saveStartDate = vi
      .spyOn(coupleSettingsService, 'saveStartDate')
      .mockResolvedValue({ relationshipStart: null, weddingDate: null });
    const user = await openDatePage(['settings-dates-together-since', 'settings-date-row']);
    const field = screen.getByTestId('settings-together-since-field');
    expect(field).toHaveValue('2022-02-03T12:00');
    fireEvent.change(field, { target: { value: '2021-10-04T18:00' } });
    expect(saveButton()).toBeEnabled();
    expect(lookupPartnerId).not.toHaveBeenCalled();

    await user.click(saveButton());

    const box = await screen.findByTestId('settings-field-error');
    expect(lookupPartnerId).toHaveBeenCalledTimes(1);
    expect(box.textContent).toBe('Link a partner first to set your start date');
    expect(window.location.pathname).toBe('/settings/dates/together-since/date');
    expect(screen.getByTestId('settings-together-since-field')).toHaveValue('2021-10-04T18:00');
    expect(saveStartDate).not.toHaveBeenCalled();
    expect(useAppStore.getState().coupleSettings).toEqual(LINKED_SINCE);
  });
});
