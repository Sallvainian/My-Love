/**
 * Global Setup: User Provisioning
 *
 * Ensures test users exist in Supabase and are linked as partner pairs.
 * Runs once before all tests via playwright.config.ts globalSetup.
 *
 * Does NOT pre-fetch auth tokens — the auth-session library handles that
 * lazily per-worker on first test.
 */
import type { FullConfig } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../../../src/types/database.types';
import type { TypedSupabaseClient } from '../factories';
import { initializeAuthSystem } from './setup';
import { authStorageInit } from '@seontechnologies/playwright-utils/auth-session';
import { TEST_USER_PASSWORD } from '../test-credentials';
import { ensureRunsHeld } from './run-lock';
import {
  getAuthPoolSize,
  getWorkerEmail,
  getWorkerPartnerEmail,
  resolveRunNumber,
  runSlots,
  runsCovering,
} from './worker-pool';
import {
  ROW_AUDIT_BASELINE_ENV,
  countPoolRows,
  getAppUserIdByEmail,
  serializeRowCounts,
} from '../helpers/row-audit';

const LEGACY_TEST_USERS = [
  { email: 'testuser1@test.example.com', displayName: 'Test User 1' },
  { email: 'testuser2@test.example.com', displayName: 'Test User 2' },
];

async function ensureUser(
  admin: TypedSupabaseClient,
  email: string,
  password: string,
  displayName: string
): Promise<void> {
  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });

  if (!createError) return;

  if (!/already.*registered/i.test(createError.message)) {
    throw new Error(`Failed to create user ${email}: ${createError.message}`);
  }

  // User exists — find and update
  const perPage = 1000;
  const maxPages = 10;
  let existingUserId: string | null = null;

  for (let page = 1; page <= maxPages; page++) {
    const { data, error: listError } = await admin.auth.admin.listUsers({ page, perPage });
    if (listError) throw new Error(`Failed to list users for ${email}: ${listError.message}`);

    const users = data?.users ?? [];
    const existing = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (existing) {
      existingUserId = existing.id;
      break;
    }
    if (users.length < perPage) break;
  }

  if (!existingUserId) {
    throw new Error(`User ${email} was expected to exist but was not found`);
  }

  const { error: updateError } = await admin.auth.admin.updateUserById(existingUserId, {
    password,
    email_confirm: true,
    user_metadata: { display_name: displayName },
  });
  if (updateError) throw new Error(`Failed to update user ${email}: ${updateError.message}`);

  // The profile row's name is written here too, because the auth-side update
  // above no longer reaches it. `sync_user_profile()` omits `display_name` from
  // its ON CONFLICT DO UPDATE on purpose --
  // `supabase/migrations/20260912030000_profile_name_email_ownership.sql:112-114`,
  // "once the row exists the profile owns its own name" -- which is right for
  // real accounts and wrong for fixtures: a spec that renames a pool account
  // and is killed before its teardown restores it (CI cancel, --max-failures,
  // OOM) would otherwise leave that row renamed for every later run with
  // nothing able to put it back. Setup is the one place allowed to overrule the
  // profile, so pool names become self-healing again rather than one-way.
  const { error: profileNameError } = await admin
    .from('users')
    .update({ display_name: displayName, updated_at: new Date().toISOString() })
    .eq('id', existingUserId);
  if (profileNameError) {
    throw new Error(
      `Failed to reset the profile display name for ${email}: ${profileNameError.message}`
    );
  }
}

async function linkUserPair(
  admin: TypedSupabaseClient,
  firstEmail: string,
  secondEmail: string
): Promise<void> {
  const firstUserId = await getAppUserIdByEmail(admin, firstEmail);
  const secondUserId = await getAppUserIdByEmail(admin, secondEmail);

  const { error: e1 } = await admin
    .from('users')
    .update({ partner_id: secondUserId })
    .eq('id', firstUserId);
  if (e1) throw new Error(`Failed to link ${firstEmail} to ${secondEmail}: ${e1.message}`);

  const { error: e2 } = await admin
    .from('users')
    .update({ partner_id: firstUserId })
    .eq('id', secondUserId);
  if (e2) throw new Error(`Failed to link ${secondEmail} to ${firstEmail}: ${e2.message}`);
}

export default async function globalSetup(config: FullConfig): Promise<void> {
  // Each parallel slot owns one pool pair (worker-pool.ts), so a run with more
  // workers than pairs would have to share accounts between live workers.
  // Refuse it before anything is provisioned rather than let a slot wrap.
  const authPoolSize = getAuthPoolSize();
  if (config.workers > authPoolSize) {
    throw new Error(
      `[global-setup] ${config.workers} workers but only ${authPoolSize} worker pairs: ` +
        'each worker needs a pair of its own. Run with fewer workers or raise ' +
        'PLAYWRIGHT_AUTH_POOL_SIZE.'
    );
  }

  // Only this run's own pairs are provisioned, linked and counted below: one per
  // worker, from the run's first pair (worker-pool.ts). Another run going at the
  // same time owns the other pairs, and resetting an account's password, name or
  // partner link under a live test is what a second run must never do. The two
  // legacy accounts are run 0's, so a run numbered 1 or more leaves them alone too.
  const run = resolveRunNumber();
  const slots = runSlots(run, config.workers, authPoolSize);

  // Every run number whose pairs this run uses is held before any account is
  // touched: its own, taken as the config loaded, and for a run 0 with more than
  // two workers the next runs' too, or it stops if one of those is going
  // (run-lock.ts).
  await ensureRunsHeld(runsCovering(slots));

  // Initialize the auth system (provider + config) so authStorageInit works
  initializeAuthSystem();

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      `[global-setup] Missing env vars: SUPABASE_URL=${url ? 'set' : 'unset'}, ` +
        `SUPABASE_SERVICE_ROLE_KEY=${serviceRoleKey ? 'set' : 'unset'}. ` +
        'Ensure Supabase local is running.'
    );
  }

  const admin = createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Create legacy users
  if (run === 0) {
    for (const user of LEGACY_TEST_USERS) {
      await ensureUser(admin, user.email, TEST_USER_PASSWORD, user.displayName);
    }
  }

  // Create this run's worker pool users + partners
  for (const i of slots) {
    await ensureUser(admin, getWorkerEmail(i), TEST_USER_PASSWORD, `Test Worker ${i}`);
    await ensureUser(
      admin,
      getWorkerPartnerEmail(i),
      TEST_USER_PASSWORD,
      `Test Worker ${i} Partner`
    );
  }

  // Link partner pairs
  if (run === 0) {
    await linkUserPair(admin, LEGACY_TEST_USERS[0].email, LEGACY_TEST_USERS[1].email);
  }
  for (const i of slots) {
    await linkUserPair(admin, getWorkerEmail(i), getWorkerPartnerEmail(i));
  }

  // Initialize storage directories (empty storage-state.json files)
  // so Playwright can find them before the first lazy auth fetch
  if (run === 0) authStorageInit({ environment: 'local', userIdentifier: 'default' });
  for (const i of slots) {
    authStorageInit({ environment: 'local', userIdentifier: `worker-${i}` });
    authStorageInit({ environment: 'local', userIdentifier: `worker-${i}-partner` });
  }

  // Leftover-row audit baseline, taken once provisioning and linking are done.
  // globalTeardown recounts and fails the run when any count grew (row-audit.ts).
  process.env[ROW_AUDIT_BASELINE_ENV] = serializeRowCounts(await countPoolRows(admin, slots));

  console.log(
    `[global-setup] Run ${run}: provisioned worker pairs ${slots.join(', ')}` +
      (run === 0 ? ' + legacy users' : '')
  );
}
