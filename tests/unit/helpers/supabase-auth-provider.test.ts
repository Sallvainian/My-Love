import type { APIRequestContext } from '@playwright/test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseAuthProvider } from '../../support/auth/supabase-auth-provider';

const fake = vi.hoisted(() => ({
  /** Every email the provider signed in as. */
  signedIn: [] as string[],
  /** Every storage state the provider saved, with the path it saved it to. */
  saved: [] as { path: string; state: { origins: { origin: string }[] } }[],
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    auth: {
      signInWithPassword: async ({ email }: { email: string }) => {
        fake.signedIn.push(email);
        return { data: { session: { access_token: 'token' } }, error: null };
      },
    },
  }),
}));
vi.mock('@seontechnologies/playwright-utils/auth-session', () => ({
  getStorageStatePath: ({ userIdentifier }: { userIdentifier: string }) => `state/${userIdentifier}`,
  saveStorageState: (path: string, state: { origins: { origin: string }[] }) => {
    fake.saved.push({ path, state });
  },
}));

const request = {} as APIRequestContext;

describe('SupabaseAuthProvider', () => {
  beforeEach(() => {
    fake.signedIn.length = 0;
    fake.saved.length = 0;
    vi.stubEnv('SUPABASE_URL', 'http://127.0.0.1:54321');
    vi.stubEnv('SUPABASE_ANON_KEY', 'anon');
    vi.stubEnv('BASE_URL', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("saves the sign-in under the origin of the run's own dev server", async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', '1');
    const provider = new SupabaseAuthProvider();
    const state = await provider.manageAuthToken(request, {
      environment: 'local',
      userIdentifier: 'worker-2',
    });

    expect(provider.getBaseUrl()).toBe('http://localhost:5174');
    expect(fake.signedIn).toEqual(['testworker2@test.example.com']);
    expect(fake.saved).toHaveLength(1);
    expect(fake.saved[0].path).toBe('state/worker-2');
    expect(fake.saved[0].state.origins.map((entry) => entry.origin)).toEqual([
      'http://localhost:5174',
    ]);
    expect(provider.extractToken(state)).toBe('token');
  });

  it('saves it under port 5173 in an unnumbered run', async () => {
    vi.stubEnv('PLAYWRIGHT_RUN', undefined);
    await new SupabaseAuthProvider().manageAuthToken(request, {
      environment: 'local',
      userIdentifier: 'worker-0-partner',
    });

    expect(fake.signedIn).toEqual(['testworker0-partner@test.example.com']);
    expect(fake.saved[0].state.origins.map((entry) => entry.origin)).toEqual([
      'http://localhost:5173',
    ]);
  });
});
