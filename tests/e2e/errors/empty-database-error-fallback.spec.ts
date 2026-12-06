import { faker } from '@faker-js/faker';
import { log } from '@seontechnologies/playwright-utils';
import { test, expect } from '../../support/merged-fixtures';
import { dismissWelcomeSplash } from '../../support/helpers/welcome-splash';
import { createDatabaseErrorEnvelope } from '../../support/factories/database-error-envelope';
import { isoDateDaysFromNow, resolveOwnPair } from '../../support/helpers/events';
import { fillNewEventForm, openNewEventForm } from '../../support/helpers/new-date-forms';
import { openDatesList, openSettingsFromHome } from '../../support/helpers/settings-screen';
import { EVENTS_WRITE } from '../../support/helpers/reads';

test.describe('DW-39 empty database error fallback', () => {
  test(
    '[P1] DW39-E2E-001 a blank database error leaves the event form ready to retry',
    // This test deliberately injects the 400 that the form must explain.
    { annotation: [{ type: 'skipNetworkMonitoring' }] },
    async ({ page, authToken, interceptNetworkCall, supabaseAdmin }) => {
      expect(authToken).not.toBe('');
      const label = `DW39 event ${faker.string.uuid()}`;
      const anchor = new Date();
      const eventDate = isoDateDaysFromNow(10, anchor);
      const errorEnvelope = createDatabaseErrorEnvelope();
      const expectedMessage =
        '[EventsService.createEvent] Database error: An unknown database error occurred';

      await dismissWelcomeSplash(page);
      // Fulfill the write before navigation. Existing worker-pool events stay
      // untouched, and no seed, insertion, or cleanup reaches the database.
      const rejectedCreate = interceptNetworkCall({
        method: 'POST',
        url: EVENTS_WRITE,
        fulfillResponse: { status: 400, body: errorEnvelope },
      });

      await log.step('Given an event form with a valid label and future date');
      // The Dates list's own events load has settled, so the store and list
      // checks below read loaded state rather than a list that has not arrived
      // yet.
      await openSettingsFromHome(page, interceptNetworkCall);
      await openDatesList(page, interceptNetworkCall);
      const { userId } = await resolveOwnPair(supabaseAdmin);
      expect(await page.evaluate(() => window.__APP_STORE__?.getState().userId)).toBe(userId);
      await openNewEventForm(page);
      const form = page.getByTestId('settings-new-event-page');
      const labelInput = page.getByTestId('settings-new-event-name-field');
      const dateInput = page.getByTestId('settings-new-event-date-field');
      const submit = page.getByTestId('settings-form-add');
      await expect(form).toBeVisible();
      await fillNewEventForm(page, { label, date: eventDate });

      await log.step('When submitting receives a database error containing only whitespace');
      await submit.click();
      const response = await rejectedCreate;
      expect(response.status).toBe(400);
      expect(response.responseJson).toEqual(errorEnvelope);
      expect(response.requestJson).toMatchObject({
        user_id: userId,
        label,
        event_date: eventDate,
      });

      // A rejected create changes no store field. The new error proves that
      // addEvent returned its failure before checking the store; eventsError
      // is load-only, and an enabled submit alone could be its initial state.
      const alert = page.getByTestId('settings-form-error');
      await expect(alert).toHaveText(expectedMessage);
      await expect(submit).toBeEnabled();
      const storedEvents = await page.evaluate((attemptedLabel) => {
        const state = window.__APP_STORE__?.getState();
        if (!state) throw new Error('The app store is unavailable');
        return state.events.filter((event) => event.label === attemptedLabel);
      }, label);
      expect(storedEvents).toEqual([]);

      await log.step('Then the fallback and retained inputs allow another attempt');
      await expect(alert).toHaveAttribute('role', 'alert');
      await expect(form).toBeVisible();
      await expect(labelInput).toHaveValue(label);
      await expect(dateInput).toHaveValue(eventDate);
      await expect(submit).toBeEnabled();
      await expect(page.getByTestId('settings-cancel')).toBeEnabled();

      // And no event row was added behind it.
      await page.getByTestId('settings-cancel').click();
      await expect(page).toHaveURL(/\/settings\/dates$/);
      await expect(
        page.locator('[data-testid^="settings-dates-event-"]').filter({ hasText: label })
      ).toHaveCount(0);
    }
  );
});
