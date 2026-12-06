/**
 * E2E: Daily, Photos, Partner and Settings open with no full-screen spinner and
 * with their saved data on the first frame (epic 15, story 3).
 *
 * Each screen is opened three ways, and every way is measured frame by frame
 * (`tests/support/helpers/first-frames.ts`):
 *  - the first tap since the page loaded, online;
 *  - the same tap with the device offline (the saved copies are on the device);
 *  - a reload onto the screen.
 * From the action (the tap; for a reload, the first frame with the dock, since
 * the start-up screen is not under test) every frame is the screen with its
 * saved data, or Home before the screen replaces it. No frame holds a spinner
 * or a loading screen, Daily's "Loading today's question…" or Partner's "Loading
 * your streak..." and "Loading partner information", or Photos' skeleton. Each
 * way saves a screenshot as the screen first shows, for the review.
 *
 * One fixture: today and three days ago seeded with both picks (cleared before
 * and after), so Daily has a revealed day and Partner a streak. Photos is
 * opened twice over: with the worker pair's album empty, so it must draw its
 * empty state, and with two photos of the pair seeded (removed after), so it
 * must draw its grid; a skeleton put back on either kind of saved album shows.
 */
import type { Page } from '@playwright/test';
import { test as base, expect } from '../../support/merged-fixtures';
import { clearPairDays, seedPairDays } from '../../support/factories/daily-question';
import { resolveWorkerPairIds } from '../../support/factories/events';
import { waitClearOfDailyTurns } from '../../support/helpers/events';
import { homeShown, reviewShot } from '../../support/helpers/first-frame-steps';
import {
  firstCountedFrame,
  installFirstFrames,
  letFramesPass,
  startFrames,
  startFramesOnNextLoad,
  stopRecording,
  type Recording,
} from '../../support/helpers/first-frames';
import { savedLocalCopy } from '../../support/helpers/local-copy';
import { navigateTo, type NavDestination } from '../../support/helpers/navigation';
import { goOffline } from '../../support/helpers/offline';
import { expectAlbumIsSeeded, savedPhotoIds, seedPhotos } from '../../support/helpers/photos';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

// Tracing corrupts when the context goes offline (see network-status.spec.ts).
base.use({ trace: 'off', video: 'off' });

const test = base.extend<{ seeded: void }>({
  seeded: [
    async ({ page, supabaseAdmin, cleanup }, use, testInfo) => {
      await waitClearOfDailyTurns(testInfo);
      const pair = await resolveWorkerPairIds(supabaseAdmin);
      await clearPairDays(supabaseAdmin, pair);
      cleanup.defer("clear the pair's daily days", () => clearPairDays(supabaseAdmin, pair));
      await seedPairDays(
        supabaseAdmin,
        pair,
        [0, 3].map((daysAgo) => ({ daysAgo, picks: 'both' as const }))
      );
      await dismissWelcomeSplash(page);
      await installFirstFrames(page, { watch: [...WATCHED] });
      await use();
    },
    { auto: true },
  ],
});

/** The test ids each frame reports on. */
const WATCHED = [
  'home-view',
  'daily-question-view',
  'daily-reveal',
  'daily-loading',
  'partner-view',
  'partner-name',
  'partner-streak-card',
  'partner-streak-loading',
  'photo-gallery-empty-state',
  'photo-gallery-grid',
  'photo-gallery-skeleton',
  'settings-view',
] as const;

interface Screen {
  destination: NavDestination;
  path: string;
  /** Every one of these is drawn in each frame that shows the screen */
  required: string[];
  /** None of these is ever drawn from the action on */
  forbidden: string[];
  /** The copies the screen's saved data is read from, saved before the way in */
  copies: string[];
  /** Photos only: how many photos of the worker pair are seeded first (0: the album is empty) */
  photos?: number;
}

const SCREENS: Record<string, Screen> = {
  daily: {
    destination: 'daily',
    path: '/daily',
    required: ['daily-question-view', 'daily-reveal'],
    forbidden: ['daily-loading'],
    copies: ['daily-days'],
  },
  'photos-empty': {
    destination: 'photos',
    path: '/photos',
    // The worker pair has no photos, so the saved album is empty
    required: ['photo-gallery-empty-state'],
    forbidden: ['photo-gallery-skeleton', 'photo-gallery-grid'],
    copies: ['photos'],
    photos: 0,
  },
  photos: {
    destination: 'photos',
    path: '/photos',
    // Two photos are seeded, so the saved album is not empty
    required: ['photo-gallery-grid'],
    forbidden: ['photo-gallery-skeleton', 'photo-gallery-empty-state'],
    copies: ['photos'],
    photos: 2,
  },
  partner: {
    destination: 'partner',
    path: '/partner',
    // The streak card is drawn only with the partner loaded: no "Loading partner information"
    required: ['partner-view', 'partner-name', 'partner-streak-card'],
    forbidden: ['partner-streak-loading'],
    copies: ['partner', 'daily-streak'],
  },
  settings: {
    destination: 'settings',
    path: '/settings',
    required: ['settings-view'],
    forbidden: [],
    copies: [],
  },
};

const WAYS = ['tap-online', 'tap-offline', 'reload'] as const;

/** The screen's saved copies are on the device. */
async function copiesSaved(page: Page, screen: Screen) {
  for (const kind of screen.copies) {
    await expect
      .poll(() => savedLocalCopy<unknown>(page, kind), `premise: the ${kind} copy is saved`)
      .not.toBeNull();
  }
}

/** What is wrong with a frame that should show `screen`, or null. */
function screenFault(
  frame: Recording['frames'][number],
  screen: Screen,
  homeAllowed: boolean
): string | null {
  if (frame.spinner) return 'a spinner is visible';
  if (frame.loadingScreen) return `the ${frame.loadingScreen} shows`;
  const forbidden = screen.forbidden.filter((id) => frame.present.includes(id));
  if (forbidden.length > 0) return `${forbidden.join(', ')} is drawn`;
  if (homeAllowed && frame.present.includes('home-view')) return null;
  const missing = screen.required.filter((id) => !frame.present.includes(id));
  if (missing.length > 0) return `${missing.join(', ')} is not drawn`;
  return null;
}

/**
 * Every frame from the action on is `screen` with its saved data (a tap: or
 * Home, the screen it left), with no spinner and no loading screen.
 */
function expectOpenedAtOnce(recording: Recording, screen: Screen, reload: boolean) {
  const { frames } = recording;
  const first = firstCountedFrame(recording, reload);
  const faults: string[] = [];
  frames.forEach((frame, index) => {
    const at = `frame ${index} (${Math.round(frame.t - frames[0].t)} ms)`;
    if (index < first) {
      // Before the action: the previous screen, never a spinner replacing it
      if (!reload && (frame.spinner || frame.loadingScreen)) {
        faults.push(`${at}: a spinner or loading screen replaces the previous screen`);
      }
      return;
    }
    const fault = screenFault(frame, screen, !reload);
    if (fault) faults.push(`${at}: ${fault}`);
  });
  const what = `every frame after the action is Home or ${screen.destination}, with its data`;
  expect(faults, what).toEqual([]);
}

test.describe('Daily, Photos, Partner and Settings open with no spinner', () => {
  test.describe.configure({ timeout: 120_000 });

  for (const [name, screen] of Object.entries(SCREENS)) {
    for (const way of WAYS) {
      test(`[P0] ${name}: ${way}`, async ({ page, supabaseAdmin, cleanup }, testInfo) => {
        const reload = way === 'reload';
        const album = screen.photos
          ? await seedPhotos(supabaseAdmin, cleanup, screen.photos, 'first-frame')
          : [];
        // Premise: the pair's album holds exactly the seeded photos (none: it is empty)
        if (screen.photos !== undefined) await expectAlbumIsSeeded(supabaseAdmin, album);
        /** Photos only: the saved `photos` copy holds exactly the album. */
        const albumSaved = async () => {
          if (screen.photos === undefined) return;
          await expect
            .poll(
              async () => (await savedPhotoIds(page))?.sort(),
              'premise: the photos copy holds the album'
            )
            .toEqual(album.map((photo) => photo.id).sort());
        };
        if (reload) {
          // Visit the screen once, so its data is saved on the device, then reload onto it
          await page.goto(screen.path);
          await expect(page.getByTestId('nav-dock')).toBeVisible();
          await expect(page.getByTestId('app-data-loading-screen')).toHaveCount(0);
          await copiesSaved(page, screen);
          await albumSaved();
          await startFramesOnNextLoad(page);
          await page.reload();
        } else {
          await page.goto('/');
          await homeShown(page);
          await expect(page.getByTestId('home-view')).toBeVisible();
          await copiesSaved(page, screen);
          await albumSaved();
          if (way === 'tap-offline') {
            await goOffline(page, true);
            await expect(page.getByTestId('network-status-label')).toHaveText('Offline');
          }
          await startFrames(page);
          await navigateTo(page, screen.destination);
        }

        for (const id of screen.required) {
          await expect(page.getByTestId(id).first()).toBeVisible();
        }
        // A screenshot of the screen as it first shows, for the review
        await reviewShot(page, testInfo, `first-frame-${name}-${way}`, {
          gone: [page.getByTestId('home-view')],
        });
        if (screen.destination === 'partner') {
          // The partner's own display name, as the saved partner copy holds it
          const copy = await savedLocalCopy<{
            status: string;
            partner?: { displayName: string };
          }>(page, 'partner');
          expect(copy?.status, 'premise: the saved partner is linked').toBe('linked');
          const displayName = copy?.partner?.displayName ?? '';
          expect(displayName, 'premise: the partner has a name').not.toBe('');
          await expect(page.getByTestId('partner-name')).toHaveText(displayName);
        }
        // Late frames, and the screen's own refresh, are in the recording
        await letFramesPass(page, 60);

        expectOpenedAtOnce(await stopRecording(page), screen, reload);
      });
    }
  }
});
