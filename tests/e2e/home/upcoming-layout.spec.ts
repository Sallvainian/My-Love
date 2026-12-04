/**
 * E2E: how Home's Upcoming area lays out its cards (story 17.17)
 *
 * At a phone size (390x844), with events seeded for the worker's pair:
 * - three cards sit two per row: the first two side by side, the third under
 *   the first (HOME-11, "two per row")
 * - with seven upcoming events the six soonest show, and nothing on Home says
 *   more exist: the Upcoming area is its heading row and those six cards, and
 *   Home's words outside the daily message never say "more" (HOME-11,
 *   "nothing to say more exist")
 *
 * The grid that holds the cards has no test id, so it is reached as the parent
 * of the first card.
 *
 * The page clock is `clockAnchor()` (noon of the live day, at or behind real
 * time) and every seeded date is counted from it, so the cards are upcoming
 * whenever the run happens.
 *
 * Accounts: this worker's pooled pair. Its events are cleared before each
 * seed and after each test, and its anniversaries before each seed: Home lists
 * both in the one grid, and an earlier run stopped mid-test can leave either.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';
import {
  clearPairAnniversaries,
  clearPairEvents,
  resolveWorkerPairIds,
  seedEvents,
} from '../../support/factories/events';
import {
  clearOwnPairEvents,
  clockAnchor,
  waitClearOfDailyTurns,
} from '../../support/helpers/events';
import { openHome } from '../../support/helpers/home-screen';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';

/** A seeded event: its place in date order, and its date in days after the anchor. */
type LayoutEvent = { place: string; daysFromAnchor: number };

const labelOf = ({ place }: LayoutEvent) => `${place} Layout E2E`;
const cardIdOf = ({ place }: LayoutEvent) => `event-countdown-${place.toLowerCase()}-layout-e2e`;

/** Every card this file seeds, whatever its place. */
const LAYOUT_CARDS = /^event-countdown-\w+-layout-e2e$/;

/** Bounding boxes are compared to within half a CSS pixel. */
const HALF_PIXEL = 0.5;

/**
 * Clear the pair's events and anniversaries, then seed `events` in the order
 * given, all owned by the signed-in half of the pair.
 */
async function seedLayoutEvents(
  supabaseAdmin: TypedSupabaseClient,
  anchor: Date,
  events: LayoutEvent[]
): Promise<void> {
  const pair = await resolveWorkerPairIds(supabaseAdmin);
  await clearPairEvents(supabaseAdmin, pair);
  await clearPairAnniversaries(supabaseAdmin, pair);
  await seedEvents(
    supabaseAdmin,
    pair,
    events.map((event) => ({ label: labelOf(event), dayOffset: event.daysFromAnchor })),
    anchor
  );
}

/**
 * The Upcoming area as the page drew it, read from the grid that is the parent
 * of the card `cardTestId`: each of the grid's children with its box, the
 * words of the row before the grid, and the test id of what follows it.
 */
async function readUpcomingArea(page: Page, cardTestId: string) {
  return page.getByTestId(cardTestId).evaluate((card) => {
    const grid = card.parentElement;
    if (!grid) throw new Error('the card has no parent');
    const before = grid.previousElementSibling;
    return {
      viewWidth: window.innerWidth,
      viewHeight: window.innerHeight,
      cards: Array.from(grid.children, (child) => {
        const box = child.getBoundingClientRect();
        return {
          testId: child.getAttribute('data-testid'),
          top: box.top,
          left: box.left,
          right: box.right,
          bottom: box.bottom,
        };
      }),
      rowBefore: {
        text: before?.textContent ?? null,
        parts: Array.from(before?.children ?? [], (part) => ({
          tag: part.tagName,
          testId: part.getAttribute('data-testid'),
          text: part.textContent,
        })),
      },
      testIdAfter: grid.nextElementSibling?.getAttribute('data-testid') ?? null,
    };
  });
}

test.afterEach(async ({ supabaseAdmin }) => {
  await clearOwnPairEvents(supabaseAdmin);
});

test.describe("Home's Upcoming area at a phone size", () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
    await page.setViewportSize(PHONE_VIEWPORT);
  });

  test('[P1] should lay the cards out two per row', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: three upcoming events, seeded out of date order
    await waitClearOfDailyTurns(testInfo);
    const anchor = clockAnchor();
    const first: LayoutEvent = { place: 'First', daysFromAnchor: 3 };
    const second: LayoutEvent = { place: 'Second', daysFromAnchor: 11 };
    const third: LayoutEvent = { place: 'Third', daysFromAnchor: 20 };
    await seedLayoutEvents(supabaseAdmin, anchor, [third, first, second]);
    await page.clock.install({ time: anchor });

    // WHEN: Home opens and shows the three cards, soonest first
    await openHome(page, interceptNetworkCall);
    await expect(page.getByTestId(LAYOUT_CARDS).getByRole('heading', { level: 3 })).toHaveText([
      labelOf(first),
      labelOf(second),
      labelOf(third),
    ]);

    // THEN: the grid holds exactly those three cards, in date order
    const area = await readUpcomingArea(page, cardIdOf(first));
    expect(area.viewWidth, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.width);
    expect(area.viewHeight, 'premise: the page is at phone size').toBe(PHONE_VIEWPORT.height);
    expect(area.cards.map((card) => card.testId)).toEqual([
      cardIdOf(first),
      cardIdOf(second),
      cardIdOf(third),
    ]);
    const [one, two, three] = area.cards;
    const boxes = JSON.stringify({ one, two, three });

    // AND: cards 1 and 2 share a row, card 2 to the right of card 1, inside the screen
    expect(Math.abs(two.top - one.top), `cards 1 and 2 start level: ${boxes}`).toBeLessThan(
      HALF_PIXEL
    );
    expect(two.left, `card 2 starts right of card 1: ${boxes}`).toBeGreaterThanOrEqual(one.right);
    expect(two.right, `card 2 ends inside the screen: ${boxes}`).toBeLessThanOrEqual(
      PHONE_VIEWPORT.width
    );

    // AND: card 3 starts the next row, under card 1
    expect(three.top, `card 3 starts below card 1: ${boxes}`).toBeGreaterThanOrEqual(one.bottom);
    expect(Math.abs(three.left - one.left), `card 3 sits under card 1: ${boxes}`).toBeLessThan(
      HALF_PIXEL
    );
  });

  test('[P1] should show six of seven events and nothing that says more exist', async ({
    page,
    supabaseAdmin,
    interceptNetworkCall,
  }, testInfo) => {
    // GIVEN: seven upcoming events, seeded out of date order
    await waitClearOfDailyTurns(testInfo);
    const anchor = clockAnchor();
    const places = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh'];
    const [first, second, third, fourth, fifth, sixth, seventh] = places.map(
      (place, index): LayoutEvent => ({ place, daysFromAnchor: 3 + index * 7 })
    );
    const shown = [first, second, third, fourth, fifth, sixth];
    await seedLayoutEvents(supabaseAdmin, anchor, [
      fourth,
      seventh,
      second,
      sixth,
      first,
      fifth,
      third,
    ]);
    await page.clock.install({ time: anchor });

    // WHEN: Home opens and shows the six soonest, in date order, above the daily message
    await openHome(page, interceptNetworkCall);
    await expect(page.getByTestId(LAYOUT_CARDS).getByRole('heading', { level: 3 })).toHaveText(
      shown.map(labelOf)
    );
    await expect(page.getByTestId('daily-message')).toBeVisible();

    // THEN: the seventh has no card
    await expect(page.getByTestId(cardIdOf(seventh))).toHaveCount(0);

    // AND: the Upcoming area is its heading row, then a grid of those six cards and
    // nothing else, then the daily message
    const area = await readUpcomingArea(page, cardIdOf(first));
    expect(area.cards.map((card) => card.testId)).toEqual(shown.map(cardIdOf));
    expect(area.rowBefore.parts).toEqual([
      { tag: 'H2', testId: null, text: 'Upcoming' },
      { tag: 'BUTTON', testId: 'home-add-event', text: 'Add' },
    ]);
    expect(area.rowBefore.text).toBe('UpcomingAdd');
    expect(area.testIdAfter).toBe('daily-message');

    // AND: none of Home's words outside the daily message say "more" (the built-in
    // messages use that word, so the message is left out). Each run of text is
    // read on its own: `textContent` joins neighbouring lines with no space
    // ("00sMore dates"), which would hide a "More" that starts or ends a line.
    const homeWords = await page.getByRole('main').evaluate((main) => {
      const copy = main.cloneNode(true) as HTMLElement;
      const messages = copy.querySelectorAll('[data-testid="daily-message"]');
      messages.forEach((message) => message.remove());
      const walker = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
      const pieces: string[] = [];
      while (walker.nextNode()) {
        const piece = walker.currentNode.textContent?.trim();
        if (piece) pieces.push(piece);
      }
      return { messagesLeftOut: messages.length, pieces };
    });
    expect(homeWords.messagesLeftOut, 'premise: the daily message is inside main').toBe(1);
    expect(homeWords.pieces, 'premise: the words read are the Upcoming cards too').toContain(
      labelOf(sixth)
    );
    expect(homeWords.pieces.filter((piece) => /\bmore\b/i.test(piece))).toEqual([]);
  });
});
