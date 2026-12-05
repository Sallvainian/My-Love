/**
 * Story 16.5: the couple's streak the both-answered push carries for the iOS shell. The fake
 * database and fixtures are `handlerTestKit.ts`'s, shared with `handler.daily.test.ts`, which holds
 * the exact both-answered payload and the "same whatever the streak" check.
 *
 * `both-answered-push.fixture.json` is that push as the handler builds it for the kit's rows. The
 * shell's own check (`scripts/pushed-streak/test.zsh`, run on a Mac, not by CI) feeds the same
 * file to the Swift code that keeps the streak, so the field names the shell reads are tied to
 * the ones the sender writes: the test here fails when the sender's push differs from the file,
 * and the shell's check fails when the file is one the Swift code keeps no streak from.
 */

import { assertEquals, assertFalse } from 'jsr:@std/assert@1';

import type { ApnsClient } from './apns.ts';
import bothAnsweredPush from './both-answered-push.fixture.json' with { type: 'json' };
import { handleSendPush, STREAK_READ_TIMEOUT_MS, type PushRequestRow } from './handler.ts';
import {
  BOTH_POST,
  EVENING_POST,
  KIT_STREAK,
  NOW,
  NUDGE_POST,
  ZEROS,
  dailyNudge,
  eveningSelf,
  fakeDb,
  fakeTimers,
  postDaily,
  request,
  secondPick,
} from './handlerTestKit.ts';

/** The both-answered payload exactly as it was before it carried a streak (story 11.2). */
const WITHOUT_STREAK = {
  kind: 'daily_both_answered',
  aps: {
    alert: { title: "You both answered today's question", body: 'Click to see what your partner answered!' },
    'thread-id': 'partner-activity',
    sound: 'default',
    badge: 0,
  },
};

/** Runs `run` with `console.error` replaced, and gives back every call's arguments. */
async function withErrorsCaught(run: () => Promise<void>): Promise<unknown[][]> {
  const calls: unknown[][] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    calls.push(args);
  };
  try {
    await run();
  } finally {
    console.error = original;
  }
  return calls;
}

Deno.test('the streak is read once, for the day\'s pair in its stored order, as the recipient sees it, at the sender\'s clock', async () => {
  const streakReads: string[] = [];
  const legacyReads: string[] = [];
  // The day's pair is (user_a: recipient, user_b: sender); `sender` picked second.
  const { claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, streakReads, legacyReads });
  assertEquals(streakReads, ['getCoupleStreak recipient sender recipient 2027-01-15T08:00:00.000Z']);
  assertEquals(new Date(NOW).toISOString(), '2027-01-15T08:00:00.000Z');
  assertEquals(legacyReads, []);
  assertEquals(claimed[0].payload.streak, {
    user_id: 'recipient',
    partner_id: 'sender',
    answer: { status: 'ok', streak: KIT_STREAK },
  });
  assertEquals(claimed[0].payload.aps['mutable-content'], 1);
});

Deno.test('a second pick by the first seat carries the streak for the second seat, the pair still in its stored order', async () => {
  const streakReads: string[] = [];
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request(BOTH_POST), {
    db: fakeDb({
      dailyPick: { ...secondPick, user_id: 'recipient' },
      senderDevices: [{ token: 'tok-s', environment: 'sandbox', updated_at: '2100-01-01T00:00:00.000Z' }],
      claimed,
      streakReads,
    }),
    apns: null,
    now: () => NOW,
  });
  assertEquals(streakReads, ['getCoupleStreak recipient sender sender 2027-01-15T08:00:00.000Z']);
  assertEquals(claimed.length, 1);
  assertEquals(claimed[0].payload.streak?.user_id, 'sender');
  assertEquals(claimed[0].payload.streak?.partner_id, 'recipient');
});

Deno.test('the streak goes out as the database gave it, whatever it holds', async () => {
  const odd = { held: 0, run: 0, today_state: 'grey', week: [], something_new: { nested: [1, 2, 3] } };
  const { claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, streak: odd });
  assertEquals(claimed[0].payload.streak?.answer, { status: 'ok', streak: odd });
});

Deno.test('a streak read that fails still records the push exactly as it was before it carried a streak, and logs', async () => {
  let result: Awaited<ReturnType<typeof postDaily>> | undefined;
  const errors = await withErrorsCaught(async () => {
    result = await postDaily(BOTH_POST, { dailyPick: secondPick, streak: new Error('db down') });
  });
  assertEquals(result?.status, 200);
  assertEquals(result?.answer, { ...ZEROS, recorded: 1 });
  assertEquals(result?.claimed[0].payload, WITHOUT_STREAK);
  assertFalse('streak' in result!.claimed[0].payload);
  assertFalse('mutable-content' in result!.claimed[0].payload.aps);
  assertEquals(errors, [['[send-push] streak read failed; the push goes without one:', 'db down']]);
});

Deno.test('a streak read that answers anything but an object still records the push as it was, and logs', async () => {
  for (const answer of [null, 'ok', 7, true, [KIT_STREAK], undefined]) {
    let result: Awaited<ReturnType<typeof postDaily>> | undefined;
    const errors = await withErrorsCaught(async () => {
      result = await postDaily(BOTH_POST, { dailyPick: secondPick, streak: answer });
    });
    const what = JSON.stringify(answer) ?? 'undefined';
    assertEquals(result?.answer, { ...ZEROS, recorded: 1 }, what);
    assertEquals(result?.claimed[0].payload, WITHOUT_STREAK, what);
    assertEquals(errors, [['[send-push] couple_streak answered no streak object; the push goes without one']], what);
  }
});

Deno.test('a failed streak read still sends to the device, without the streak', async () => {
  const sent: unknown[] = [];
  const apns: ApnsClient = {
    send: (_token, _environment, payload) => {
      sent.push(payload);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  let answer: unknown;
  const errors = await withErrorsCaught(async () => {
    const response = await handleSendPush(request(BOTH_POST), {
      db: fakeDb({
        dailyPick: secondPick,
        devices: [{ token: 'tok-a', environment: 'sandbox', updated_at: '2100-01-01T00:00:00.000Z' }],
        streak: new Error('timeout'),
      }),
      apns,
      now: () => NOW,
    });
    answer = await response.json();
  });
  assertEquals(answer, { ...ZEROS, sent: 1 });
  assertEquals(sent, [WITHOUT_STREAK]);
  assertEquals(errors, [['[send-push] streak read failed; the push goes without one:', 'timeout']]);
});

Deno.test('a streak read that stalls is given up after STREAK_READ_TIMEOUT_MS: the push is sent without the streak, and logs', async () => {
  assertEquals(STREAK_READ_TIMEOUT_MS, 3000);
  const sent: unknown[] = [];
  const apns: ApnsClient = {
    send: (_token, _environment, payload) => {
      sent.push(payload);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  const claimed: PushRequestRow[] = [];
  const streakReads: string[] = [];
  let answer: unknown;
  const timers = fakeTimers();
  try {
    const errors = await withErrorsCaught(async () => {
      const limit = timers.nextStarted();
      const posting = handleSendPush(request(BOTH_POST), {
        db: fakeDb({
          dailyPick: secondPick,
          devices: [{ token: 'tok-a', environment: 'sandbox', updated_at: '2100-01-01T00:00:00.000Z' }],
          claimed,
          streakReads,
          // A read that never answers and never fails.
          streak: new Promise(() => {}),
        }),
        apns,
        now: () => NOW,
      });
      const timer = await limit;
      assertEquals(timer.ms, STREAK_READ_TIMEOUT_MS);
      assertEquals(streakReads.length, 1);
      // The handler has gone as far as it can with the read open and the limit running: it
      // waits on the read, and nothing has gone out yet.
      await timers.turn();
      assertEquals(claimed, []);
      assertEquals(sent, []);
      // The limit runs out, on no real clock.
      timer.fire();
      answer = await (await posting).json();
    });
    assertEquals(answer, { ...ZEROS, sent: 1 });
    assertEquals(sent, [WITHOUT_STREAK]);
    assertEquals(claimed[0].payload, WITHOUT_STREAK);
    assertEquals(errors, [
      ['[send-push] streak read failed; the push goes without one:', 'no answer within 3000 ms'],
    ]);
    assertEquals(timers.started.length, 1);
  } finally {
    timers.restore();
  }
});

Deno.test('the limit on the streak read is cleared as soon as the read answers or fails', async () => {
  for (const [what, streak, carried] of [
    ['an answer', KIT_STREAK, true],
    ['a failure', new Error('db down'), false],
  ] as const) {
    const timers = fakeTimers();
    try {
      await withErrorsCaught(async () => {
        const { answer, claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, streak });
        assertEquals(answer, { ...ZEROS, recorded: 1 }, what);
        assertEquals('streak' in claimed[0].payload, carried, what);
      });
      assertEquals(
        timers.started.map((timer) => timer.ms),
        [STREAK_READ_TIMEOUT_MS],
        what
      );
      assertEquals(timers.cleared, [timers.started[0].id], what);
    } finally {
      timers.restore();
    }
  }
});

Deno.test('a recipient with no registered device gets no push, and no streak is read', async () => {
  const streakReads: string[] = [];
  const listed: string[] = [];
  const { status, answer, claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick, streakReads, listed }, []);
  assertEquals(status, 200);
  assertEquals(answer, ZEROS);
  assertEquals(claimed.length, 0);
  // The devices were read, and found empty, before the streak could be.
  assertEquals(listed, ['recipient']);
  assertEquals(streakReads, []);
});

Deno.test("the both-answered push the handler builds is the committed example the shell's check reads", async () => {
  const { claimed } = await postDaily(BOTH_POST, { dailyPick: secondPick });
  // As JSON, which is how it reaches Apple and the shell.
  assertEquals(
    JSON.parse(JSON.stringify(claimed[0].payload)),
    bothAnsweredPush,
    'The both-answered push changed. Make both-answered-push.fixture.json the new push, then run ' +
      '`zsh scripts/pushed-streak/test.zsh` on a Mac (CI does not): the shell keeps the streak by ' +
      'the names in ios/App/Shared/PushedStreakStore.swift.'
  );
});

Deno.test('what is sent to Apple is what is recorded: the streak and mutable-content included', async () => {
  const sent: unknown[] = [];
  const apns: ApnsClient = {
    send: (_token, _environment, payload) => {
      sent.push(payload);
      return Promise.resolve({ ok: true, status: 200, reason: null, timestamp: null });
    },
  };
  const claimed: PushRequestRow[] = [];
  await handleSendPush(request(BOTH_POST), {
    db: fakeDb({
      dailyPick: secondPick,
      devices: [{ token: 'tok-a', environment: 'sandbox', updated_at: '2100-01-01T00:00:00.000Z' }],
      claimed,
    }),
    apns,
    now: () => NOW,
  });
  assertEquals(sent, [
    {
      ...WITHOUT_STREAK,
      streak: { user_id: 'recipient', partner_id: 'sender', answer: { status: 'ok', streak: KIT_STREAK } },
      aps: { ...WITHOUT_STREAK.aps, 'mutable-content': 1 },
    },
  ]);
  assertEquals(claimed[0].payload, sent[0]);
});

Deno.test('a nudge and the 8 PM reminder read no streak and carry neither key', async () => {
  for (const [post, rows] of [
    [NUDGE_POST, { dailyNudge }],
    [EVENING_POST, { dailyReminder: eveningSelf, partnerId: 'sender' }],
  ] as const) {
    const streakReads: string[] = [];
    const { answer, claimed } = await postDaily(post, { ...rows, streakReads });
    assertEquals(answer, { ...ZEROS, recorded: 1 }, post.kind);
    assertEquals(streakReads, [], post.kind);
    assertFalse('streak' in claimed[0].payload, post.kind);
    assertFalse('mutable-content' in claimed[0].payload.aps, post.kind);
  }
});

Deno.test('a first pick reads no streak', async () => {
  const streakReads: string[] = [];
  const { answer } = await postDaily(BOTH_POST, { dailyPick: { ...secondPick, is_second: false }, streakReads });
  assertEquals(answer, ZEROS);
  assertEquals(streakReads, []);
});

Deno.test('a receiver who switched the both-answered push off gets no push and no streak is read', async () => {
  const streakReads: string[] = [];
  const { answer, claimed } = await postDaily(BOTH_POST, {
    dailyPick: secondPick,
    streakReads,
    preferences: { daily_both_answered: false },
  });
  assertEquals(answer, ZEROS);
  assertEquals(claimed.length, 0);
  assertEquals(streakReads, []);
});

Deno.test('the largest streak the database can give keeps the payload under Apple\'s 4,096 bytes', async () => {
  const days = (first: number, state: string) =>
    Array.from({ length: 7 }, (_, i) => ({ day: `2027-12-${String(first + i).padStart(2, '0')}`, state }));
  const worst = {
    held: 99999,
    run: 99999,
    today_state: 'orange',
    milestones: 99999,
    same: 99999,
    done: 99999,
    missed: 99999,
    // `upcoming` is the longest state name; a real week never holds seven.
    week: days(20, 'upcoming'),
    calendar_week: days(19, 'upcoming'),
  };
  const { claimed } = await postDaily(BOTH_POST, {
    dailyPick: secondPick,
    streak: worst,
    unreadCount: 99999,
  });
  // The fixture ids are short words; a real payload carries two 36-character uuids instead.
  const real = structuredClone(claimed[0].payload);
  real.streak!.user_id = '11111111-1111-4111-8111-111111111111';
  real.streak!.partner_id = '22222222-2222-4222-8222-222222222222';
  const bytes = new TextEncoder().encode(JSON.stringify(real)).length;
  assertEquals(bytes < 4096, true, `${bytes} bytes`);
  // Not vacuous: the streak is there and is most of the payload.
  assertEquals(real.streak?.answer.streak, worst);
  assertEquals(bytes > 900, true, `${bytes} bytes`);
});
