/**
 * E2E: after "Continue with Google" in the iPhone app, the sign-in wait shows on the Google
 * button alone (DW-659).
 *
 * The iPhone app's Google sign-in comes back to the sign-in screen already signed in, and the
 * screen stays up for at most 1.5 s while the app loads what Home needs. A browser never reaches
 * that state through the app (the website leaves the page for Google), so this runs against a
 * harness page that mounts the real screen with a Google sign-in that answers at once
 * (`tests/support/harnesses/login-google-wait.tsx`). At 390x844: the Google button reads
 * "Signing in..." with its spinner, and "Sign in", which nobody pressed, stays plain and disabled.
 *
 * A picture of the wait is saved under the test's output folder, for the review to open.
 */
import { test, expect } from '../../support/merged-fixtures';
import { PHONE_VIEWPORT } from '../../support/helpers/streak-up';

const HARNESS = '/tests/support/harnesses/login-google-wait.html';

test.describe('Sign-in wait after Continue with Google', () => {
  test.use({ authSessionEnabled: false, viewport: PHONE_VIEWPORT });

  test('[P2] shows "Signing in..." on the Google button and leaves Sign in plain', async ({
    page,
  }, testInfo) => {
    await page.goto(HARNESS);
    const google = page.getByTestId('google-signin-button');
    const submit = page.getByTestId('submit-button');
    await expect(page.getByTestId('login-screen')).toBeVisible();
    await expect(google).toHaveText('Continue with Google');
    await expect(submit).toHaveText('Sign in');

    await google.click();

    // The button that was pressed shows the wait.
    await expect(google).toHaveText('Signing in...');
    await expect(google.getByTestId('google-signin-button-spinner')).toBeVisible();
    await expect(google).toBeDisabled();

    // Only then: the button nobody pressed shows none.
    await expect(submit).toHaveText('Sign in');
    await expect(submit.getByTestId('submit-button-spinner')).toHaveCount(0);
    await expect(submit).toBeDisabled();
    await expect(page.getByRole('textbox', { name: 'Email' })).toBeDisabled();
    await expect(page.getByTestId('password-input')).toBeDisabled();

    await page.screenshot({ path: testInfo.outputPath('google-sign-in-wait.png') });
  });
});
