/**
 * P0 E2E: Love Notes
 *
 * Critical path: Users must be able to send and view love notes.
 * Covers message display and send functionality.
 *
 * Test IDs: 4.2-E2E-001, 4.2-E2E-002, 4.2-E2E-003
 */
import { test, expect } from '../../support/merged-fixtures';
import { deleteSentNote, noteBubble } from '../../support/helpers/love-notes';
import { LOVE_NOTES_ALL_REQUESTS } from '../../support/helpers/reads';

test.describe('Love Notes', () => {
  /**
   * The note the send test puts on the server, recorded before the send click,
   * and whether its POST answered 2xx. Deleted from `test.afterEach`, not from
   * the end of the test, so a failure or a timeout mid-test cannot leave it in
   * this worker pair's shared thread.
   */
  let sentNote: string | null = null;
  let committed = false;

  test.afterEach(async ({ supabaseAdmin }) => {
    const content = sentNote;
    const wasCommitted = committed;
    sentNote = null;
    committed = false;
    if (content) await deleteSentNote(supabaseAdmin, content, wasCommitted);
  });

  test('[P0] 4.2-E2E-001 should display love notes view', async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: User navigates to /notes
    const notesCall = interceptNetworkCall({
      url: LOVE_NOTES_ALL_REQUESTS,
    });

    await page.goto('/notes');

    // WHEN: View loads
    await notesCall;

    // THEN: Love notes interface is visible
    await expect(page.getByRole('heading', { level: 1, name: /love notes/i })).toBeVisible();
    await expect(
      page
        .getByTestId('virtualized-list')
        .or(page.getByRole('heading', { level: 3, name: 'No messages to show' }))
    ).toBeVisible();
  });

  test('[P0] 4.2-E2E-002 should display message input field', async ({
    page,
    interceptNetworkCall,
  }) => {
    // GIVEN: User is on love notes view
    const notesCall = interceptNetworkCall({
      url: LOVE_NOTES_ALL_REQUESTS,
    });

    await page.goto('/notes');
    await notesCall;

    // WHEN: View loads
    // THEN: Message input field and send button are visible
    await expect(page.getByLabel(/love note message input/i)).toBeVisible();
    await expect(page.getByLabel(/send message/i)).toBeVisible();
  });

  test('[P0] 4.2-E2E-003 should send a text message', async ({ page, interceptNetworkCall }) => {
    // GIVEN: User is on love notes with input field
    const notesCall = interceptNetworkCall({
      url: LOVE_NOTES_ALL_REQUESTS,
    });

    await page.goto('/notes');
    await notesCall;

    // WHEN: User types a message and clicks send
    const uniqueMessage = `E2E test note ${Date.now()}`;
    const messageInput = page.getByLabel(/love note message input/i);
    await messageInput.fill(uniqueMessage);
    sentNote = uniqueMessage;

    const sendCall = interceptNetworkCall({
      method: 'POST',
      url: LOVE_NOTES_ALL_REQUESTS,
    });

    await page.getByLabel(/send message/i).click();

    // THEN: Message appears in the message list (optimistic update)
    await expect(noteBubble(page, uniqueMessage).getByText(uniqueMessage)).toBeVisible();

    // The POST call should complete successfully
    const { status } = await sendCall;
    committed = status >= 200 && status < 300;
    expect(status).toBeLessThan(400);
  });
});
