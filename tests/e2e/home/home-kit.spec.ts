/**
 * E2E: Home on the style kit
 *
 * Home at 390x844 in both OS themes, read at the rendered surface: the
 * countdown cards share one kit card and one value style, the two birthdays
 * (yours, then your partner's) sit two-up, the dateless wedding reads
 * "Date TBD" in `muted`, the Upcoming row's
 * Add button opens the New event form, and the daily message is Lora italic with no
 * emoji left in Home's own chrome. The kit colours are `--kit-*` variables that
 * switch under `prefers-color-scheme`, so `emulateMedia` alone flips them.
 */
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import type { Page } from '@playwright/test';
import type { InterceptNetworkCallFn } from '@seontechnologies/playwright-utils/intercept-network-call';
import {
  COUPLE_SETTINGS_READ,
  OWN_PROFILE_READ,
  PARTNER_RECORD_READ,
  UPCOMING_EVENTS_READ,
} from '../../support/helpers/reads';
import { homeEventsSettled } from '../../support/helpers/settings-screen';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';

const KIT_CARD = {
  light: 'rgb(255, 255, 255)', // #ffffff
  dark: 'rgb(20, 25, 37)', // #141925
} as const;

const KIT_MUTED = {
  light: 'rgb(100, 107, 120)', // #646b78
  dark: 'rgb(154, 163, 178)', // #9aa3b2
} as const;

/** Kit accent (your own birthday tile). */
const KIT_ACCENT = {
  light: 'rgb(200, 33, 107)', // #c8216b
  dark: 'rgb(244, 114, 182)', // #f472b6
} as const;

/** Kit partner colour (your partner's birthday tile). */
const KIT_PARTNER = {
  light: 'rgb(124, 58, 237)', // #7c3aed
  dark: 'rgb(167, 139, 250)', // #a78bfa
} as const;

/**
 * Kit countdown value type, as computed: `text-[22px] font-bold tabular-nums`
 * in src/components/RelationshipTimers/CountdownCard.tsx.
 */
const KIT_COUNTDOWN_VALUE = { size: '22px', weight: '700', numeric: 'tabular-nums' } as const;

/**
 * Kit daily-message type, as computed: `font-lora text-[21px] font-medium italic`
 * in src/components/DailyMessage/DailyMessage.tsx.
 */
const DAILY_MESSAGE_TYPE = { style: 'italic', weight: '500', size: '21px' } as const;

/** The `border-2` every countdown card wore before the kit; no side may keep it. */
const PRE_KIT_BORDER_WIDTH = '2px';

/** The placeholder clock the dateless wedding card showed before the kit. */
const RETIRED_PLACEHOLDER_CLOCK = 'XX:XX:XX';

const COUNTDOWN_CARDS = [
  'time-together',
  'birthday-countdown-self',
  'birthday-countdown-partner',
  'event-countdown-wedding',
] as const;

/** Open Home and return once the reads behind its cards have answered — the
 * wedding card's couple settings, both birthdays' profile and partner record,
 * and the events — and the events column shows a loaded state: a stored
 * event's card or the empty placeholder, never the error or a gap. */
async function openHome(
  page: Page,
  interceptNetworkCall: InterceptNetworkCallFn,
  colorScheme: 'light' | 'dark'
) {
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.emulateMedia({ colorScheme });
  const homeReads = [
    UPCOMING_EVENTS_READ,
    COUPLE_SETTINGS_READ,
    OWN_PROFILE_READ,
    PARTNER_RECORD_READ,
  ].map((url) => interceptNetworkCall({ method: 'GET', url }));
  await page.goto('/');
  for (const { status } of await Promise.all(homeReads)) expect(status).toBe(200);
  await expect(homeEventsSettled(page)).toBeVisible();
  await expect(page.getByTestId('time-together')).toBeVisible();
  await expect(page.getByTestId('message-text')).toBeVisible();
}

test.describe('Home on the style kit', () => {
  test.beforeEach(async ({ page }) => {
    await dismissWelcomeSplash(page);
  });

  for (const colorScheme of ['light', 'dark'] as const) {
    test(`[P1] should render the countdown cards on one kit card and value style in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      for (const testId of COUNTDOWN_CARDS) {
        const card = page.getByTestId(testId);
        await expect(card).toBeVisible();

        await expect(card, testId).toHaveCSS('background-color', KIT_CARD[colorScheme]);
        for (const side of ['top', 'right', 'bottom', 'left']) {
          await expect(card, `${testId} ${side} border`).not.toHaveCSS(
            `border-${side}-width`,
            PRE_KIT_BORDER_WIDTH
          );
        }

        const value = card.getByTestId('countdown-value');
        await expect(value, testId).toHaveCSS('font-size', KIT_COUNTDOWN_VALUE.size);
        await expect(value, testId).toHaveCSS('font-weight', KIT_COUNTDOWN_VALUE.weight);
        await expect(value, testId).toHaveCSS(
          'font-variant-numeric',
          KIT_COUNTDOWN_VALUE.numeric
        );
      }
    });

    test(`[P1] should render the daily message on the kit card in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      // The daily message sits on the same kit card.
      await expect(page.getByTestId('message-card')).toHaveCSS(
        'background-color',
        KIT_CARD[colorScheme]
      );
    });

    test(`[P1] should tint your birthday tile accent and your partner's tile partner in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      // Tile tones: birthdays belong to accounts now, so your own card takes the
      // `you` (accent) tile and your partner's the `partner` tile on each device.
      const tile = (testId: string) => page.getByTestId(testId).getByTestId('countdown-tile');
      await expect(tile('birthday-countdown-self')).toHaveCSS('color', KIT_ACCENT[colorScheme]);
      await expect(tile('birthday-countdown-partner')).toHaveCSS(
        'color',
        KIT_PARTNER[colorScheme]
      );
    });

    test(`[P1] should show the dateless wedding as Date TBD in muted in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      // Dateless wedding: "Date TBD" as the value, in the kit muted colour.
      const weddingValue = page
        .getByTestId('event-countdown-wedding')
        .getByTestId('countdown-value');
      await expect(weddingValue).toHaveText('Date TBD');
      await expect(weddingValue).toHaveCSS('color', KIT_MUTED[colorScheme]);
      await expect(page.getByTestId('event-countdown-wedding')).not.toContainText(
        RETIRED_PLACEHOLDER_CLOCK
      );
    });

    test(`[P1] should set the two birthday cards side by side at phone width in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      // Birthdays sit side by side at phone width.
      await expect(page.getByTestId('birthday-countdown-self')).toBeVisible();
      await expect(page.getByTestId('birthday-countdown-partner')).toBeVisible();
      const selfBox = await page.getByTestId('birthday-countdown-self').boundingBox();
      const partnerBox = await page.getByTestId('birthday-countdown-partner').boundingBox();
      if (!selfBox || !partnerBox) throw new Error('[home-kit.spec] expected birthday boxes');
      expect(Math.round(selfBox.y)).toBe(Math.round(partnerBox.y));
      expect(Math.round(selfBox.x)).not.toBe(Math.round(partnerBox.x));
    });

    test(`[P1] should render the daily message in Lora italic with no emoji chrome in ${colorScheme}`, async ({
      page,
      interceptNetworkCall,
    }) => {
      await openHome(page, interceptNetworkCall, colorScheme);

      const type = await page.getByTestId('message-text').evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          family: style.fontFamily,
          style: style.fontStyle,
          weight: style.fontWeight,
          size: style.fontSize,
        };
      });
      expect(type.family).toMatch(/^"?Lora"?/);
      expect(type.style).toBe(DAILY_MESSAGE_TYPE.style);
      expect(type.weight).toBe(DAILY_MESSAGE_TYPE.weight);
      expect(type.size).toBe(DAILY_MESSAGE_TYPE.size);

      // An italic 500 face must actually load: a computed family names Lora
      // even when no Lora face exists, so the loaded faces are checked too.
      const loraFaces = await page.evaluate(
        async (font) =>
          (await document.fonts.load(font)).map((face) => ({
            style: face.style,
            weight: face.weight,
          })),
        `${DAILY_MESSAGE_TYPE.style} ${DAILY_MESSAGE_TYPE.weight} ${DAILY_MESSAGE_TYPE.size} Lora`
      );
      expect(loraFaces).toContainEqual({
        style: DAILY_MESSAGE_TYPE.style,
        weight: DAILY_MESSAGE_TYPE.weight,
      });

      // Bundled or user-authored text may carry emoji; Home's own chrome may
      // not. User-authored: the message text, stored events' labels and
      // descriptions (every event card but the static wedding), and the
      // anniversary list. Both birthday cards come from server reads that
      // `openHome` awaited; they are on screen before the one-shot read below
      // takes its copy.
      await expect(page.getByTestId('birthday-countdown-self')).toBeVisible();
      await expect(page.getByTestId('birthday-countdown-partner')).toBeVisible();
      const storedEvent =
        '[data-testid^="event-countdown-"]:not([data-testid="event-countdown-wedding"])';
      const userAuthored = [
        '[data-testid="message-text"]',
        `${storedEvent} [data-testid="countdown-label"]`,
        `${storedEvent} [data-testid="countdown-description"]`,
        '[data-testid^="anniversary-countdown-"] [data-testid="countdown-label"]',
        '[data-testid^="anniversary-countdown-"] [data-testid="countdown-description"]',
      ].join(', ');
      const chromeText = await page.getByRole('main').evaluate((main, selectors) => {
        const clone = main.cloneNode(true) as HTMLElement;
        clone.querySelectorAll(selectors).forEach((el) => el.remove());
        return clone.textContent ?? '';
      }, userAuthored);
      expect(chromeText).not.toMatch(/\p{Extended_Pictographic}/u);
    });
  }

  test('[P1] should show Upcoming with an Add event button that opens the New event form', async ({
    page,
    interceptNetworkCall,
  }) => {
    await openHome(page, interceptNetworkCall, 'light');

    await expect(
      page.getByRole('heading', { level: 2, name: 'Upcoming', exact: true })
    ).toBeVisible();
    const addButton = page.getByRole('button', { name: 'Add event' });
    await expect(addButton).toBeVisible();
    await expect(addButton).toHaveAttribute('data-testid', 'home-add-event');

    await addButton.click();
    await expect(page).toHaveURL(/\/settings\/dates\/new-event$/);
    await expect(page.getByTestId('settings-new-event-page')).toBeVisible();
    await expect(page.getByTestId('settings-kind-chooser')).toHaveCount(0);
  });

  test('[P1] should not render the welcome button on Home', async ({
    page,
    interceptNetworkCall,
  }) => {
    await openHome(page, interceptNetworkCall, 'light');

    await expect(page.getByLabel('View welcome message again')).toHaveCount(0);
  });
});
