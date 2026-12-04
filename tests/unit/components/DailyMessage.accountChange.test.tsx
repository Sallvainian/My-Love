/**
 * Home's message card when the account on the device changes
 *
 * The card draws `currentMessage.text`. When that message is one account's own
 * custom message, it must leave the card the moment the account does: when a
 * different account signs in over it (AUTH-17), and at sign-out, staying gone
 * through the next account's sign-in (HOME-07).
 *
 * The check that matters is the one made at once, before the pool reload the
 * sign-in starts has answered. That reload rebuilds the pool from the device
 * for the new account, so it would hide a message the change itself left on
 * the card. Each test also checks again once the reload has settled, when a
 * bundled message is what shows.
 *
 * Draws the real `<DailyMessage />` on the composed store against
 * fake-indexeddb; only Supabase and the animation library are replaced.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/api/supabaseClient', () => ({
  supabase: { from: vi.fn(), auth: {}, channel: vi.fn(), removeChannel: vi.fn() },
  getPartnerId: vi.fn(),
}));

// Render every motion element as its plain tag, dropping animation props.
const MOTION_PROPS = new Set([
  'initial', 'animate', 'exit', 'transition', 'variants', 'custom', 'drag', 'dragConstraints',
  'dragElastic', 'onDragEnd', 'whileHover', 'whileTap', 'layout',
]);
vi.mock('motion/react', () => ({
  m: new Proxy(
    {},
    {
      get: (_target, tag: string) =>
        ({ children, ...props }: Record<string, unknown> & { children?: ReactNode }) =>
          createElement(
            tag,
            Object.fromEntries(Object.entries(props).filter(([key]) => !MOTION_PROPS.has(key))),
            children
          ),
    }
  ),
  AnimatePresence: ({ children }: { children?: ReactNode }) => <>{children}</>,
}));

// Call-through spies on the sign-out deletes and cancel, so a test can wait for them.
vi.mock('../../../src/services/localCopy', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/localCopy')>();
  return { ...actual, deleteAccountCopies: vi.fn(actual.deleteAccountCopies) };
});
vi.mock('../../../src/services/imageCache', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/imageCache')>();
  return { ...actual, deleteAccountImages: vi.fn(actual.deleteAccountImages) };
});
vi.mock('../../../src/services/dateReminders', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/services/dateReminders')>();
  return { ...actual, cancelDateReminders: vi.fn(actual.cancelDateReminders) };
});

import { DailyMessage } from '../../../src/components/DailyMessage/DailyMessage';
import { cancelDateReminders } from '../../../src/services/dateReminders';
import { MESSAGE_DATA_COPY_KIND, openMyLoveDB } from '../../../src/services/dbSchema';
import { deleteAccountImages } from '../../../src/services/imageCache';
import {
  deleteAccountCopies,
  readLocalCopy,
  writeLocalCopy,
} from '../../../src/services/localCopy';
import { moodService } from '../../../src/services/moodService';
import { ACCOUNT_OWNER_STORAGE_KEY } from '../../../src/stores/slices/authSlice';
import type { AppState } from '../../../src/stores/types';
import { useAppStore } from '../../../src/stores/useAppStore';
import { formatDateISO } from '../../../src/utils/dateUtils';
import { accountDeletesSettled } from '../stores/accountDataFixtures';
import {
  A,
  aCopy,
  aCustomMessage,
  cRotationPool,
} from '../stores/loaderIdentityGuardsFixture';

const B = 'USER-B-ID';
/** Account A's own custom message: the text that must leave the card. */
const A_CUSTOM_TEXT = aCustomMessage().text;
/** The bundled daily row every account shares: the fixture's. A new object per call. */
const bundledDaily = () => cRotationPool()[0];
const BUNDLED_TEXT = bundledDaily().text;

function state() {
  return useAppStore.getState();
}

/**
 * The pool reloads a sign-in starts without awaiting them
 * (`reloadRotationPool` in authSlice.ts): each one started, and how many have
 * settled, so a test can tell "before the reload answered" from "after".
 */
const realLoadMessages = state().loadMessages;
const reloads = { started: [] as Promise<void>[], settled: 0 };
const poolReloadsSettled = () => Promise.allSettled(reloads.started);

/** Every delete and cancel a sign-out or account change has started so far has finished. */
const accountDeletesFinished = () =>
  accountDeletesSettled(
    vi.mocked(deleteAccountCopies),
    vi.mocked(deleteAccountImages),
    vi.mocked(moodService.deleteSyncedForUser),
    vi.mocked(cancelDateReminders)
  );

async function clearDevice() {
  const db = await openMyLoveDB();
  try {
    await Promise.all(
      (['messages', 'local-copies', 'image-cache', 'moods'] as const).map((store) =>
        db.clear(store)
      )
    );
  } finally {
    db.close();
  }
}

/**
 * The device and the store as account A's Home has them: the bundled row in
 * the shared `messages` store, A's custom message in A's saved copy, both in
 * the rotation pool, and A's custom message picked as today's.
 */
async function showHomeAsA() {
  const db = await openMyLoveDB();
  try {
    await db.put('messages', bundledDaily() as never);
  } finally {
    db.close();
  }
  await writeLocalCopy(A, MESSAGE_DATA_COPY_KIND, aCopy());
  useAppStore.setState({
    messages: [bundledDaily(), aCustomMessage()],
    // A copy of the pool row, never a reference into the pool.
    currentMessage: aCustomMessage(),
    messageHistory: {
      ...state().messageHistory,
      shownMessages: new Map([[formatDateISO(new Date()), aCustomMessage().id]]),
      currentIndex: 0,
      favoriteIds: [],
    },
  } as Partial<AppState>);
}

/** A's custom message is on the card: without it nothing below could fail. */
function expectCustomMessageOfAShown() {
  expect(screen.getByTestId('message-text')).toHaveTextContent(A_CUSTOM_TEXT);
}

/** The reload has answered, and the card shows the bundled message and not A's. */
async function expectBundledMessageAfterReload(card: HTMLElement) {
  await act(async () => {
    await poolReloadsSettled();
  });
  expect(reloads.settled).toBe(1);
  expect(screen.getByTestId('message-text')).toHaveTextContent(BUNDLED_TEXT);
  expect(card).not.toHaveTextContent(A_CUSTOM_TEXT);
}

beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(moodService, 'deleteSyncedForUser');
  reloads.started.length = 0;
  reloads.settled = 0;
  localStorage.removeItem(ACCOUNT_OWNER_STORAGE_KEY);
  useAppStore.setState({
    // An empty pool keeps the setup's own sign-in from starting a reload.
    messages: [],
    currentMessage: null,
    loadMessages: () => {
      const reload = realLoadMessages();
      reloads.started.push(reload);
      const settled = () => {
        reloads.settled += 1;
      };
      void reload.then(settled, settled);
      return reload;
    },
  } as Partial<AppState>);
  state().clearAuth();
  state().setAuthUser(A, 'a@example.com');
  await accountDeletesFinished();
  // After the identity setup: a sign-out's deletes are not awaited by it.
  await clearDevice();
  await showHomeAsA();
});

afterEach(async () => {
  cleanup();
  state().clearAuth();
  await poolReloadsSettled();
  // Before the spies are restored, which drops their recorded calls.
  await accountDeletesFinished();
  vi.restoreAllMocks();
  localStorage.removeItem(ACCOUNT_OWNER_STORAGE_KEY);
  await clearDevice();
});

describe("Home's message card when the account changes", () => {
  it("a different account signing in over the first takes the first account's custom message off the card", async () => {
    const { container } = render(<DailyMessage />);
    expectCustomMessageOfAShown();

    act(() => {
      state().setAuthUser(B, 'b@example.com');
    });

    // At once: B is the account, the reload has started and has not answered.
    expect(state().userId).toBe(B);
    expect(reloads.started).toHaveLength(1);
    expect(reloads.settled).toBe(0);
    expect(container).not.toHaveTextContent(A_CUSTOM_TEXT);

    await expectBundledMessageAfterReload(container);
  });

  it("sign-out takes the account's custom message off the card, and the next account's sign-in does not bring it back", async () => {
    const { container } = render(<DailyMessage />);
    expectCustomMessageOfAShown();

    act(() => {
      state().clearAuth();
    });

    // At once: nobody is signed in, and sign-out starts no reload to hide it.
    expect(state().userId).toBeNull();
    expect(reloads.started).toHaveLength(0);
    expect(container).not.toHaveTextContent(A_CUSTOM_TEXT);

    // Sign-out has finished on the device: A's saved copy is deleted.
    await act(async () => {
      await accountDeletesFinished();
    });
    expect(deleteAccountCopies).toHaveBeenCalledExactlyOnceWith(A);
    expect(await readLocalCopy(A, MESSAGE_DATA_COPY_KIND)).toBeNull();
    expect(container).not.toHaveTextContent(A_CUSTOM_TEXT);

    act(() => {
      state().setAuthUser(B, 'b@example.com');
    });

    // At once: B is the account, the reload has started and has not answered.
    expect(state().userId).toBe(B);
    expect(reloads.started).toHaveLength(1);
    expect(reloads.settled).toBe(0);
    expect(container).not.toHaveTextContent(A_CUSTOM_TEXT);

    await expectBundledMessageAfterReload(container);
  });
});
