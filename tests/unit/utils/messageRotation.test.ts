import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import {
  hashDateString,
  getDailyMessage,
  getMessageForDate,
  getAvailableHistoryDays,
  isNewDay,
} from '@/utils/messageRotation';
import { formatDateISO } from '@/utils/dateUtils';
import { loadDefaultMessages } from '@/data/defaultMessagesLoader';
import type { Message, MessageHistory } from '@/types';

/** Factory: create a minimal Message */
function createMessage(overrides: Partial<Message> = {}): Message {
  return {
    id: 1,
    text: 'I love you',
    category: 'reason',
    isCustom: false,
    createdAt: new Date('2025-01-01'),
    ...overrides,
  };
}

function createMessages(count: number): Message[] {
  return Array.from({ length: count }, (_, i) =>
    createMessage({ id: i + 1, text: `Message ${i + 1}` })
  );
}

describe('formatDateISO', () => {
  it('formats date as YYYY-MM-DD', () => {
    expect(formatDateISO(new Date(2025, 0, 5))).toBe('2025-01-05');
  });

  it('pads single-digit month and day', () => {
    expect(formatDateISO(new Date(2025, 2, 9))).toBe('2025-03-09');
  });

  it('formats the last day of the year without rolling into the next', () => {
    expect(formatDateISO(new Date(2025, 11, 31))).toBe('2025-12-31');
  });
});

describe('hashDateString', () => {
  it('returns a non-negative number', () => {
    expect(hashDateString('2025-01-01')).toBeGreaterThanOrEqual(0);
  });

  it('returns the same hash for the same date string', () => {
    const hash1 = hashDateString('2025-06-15');
    const hash2 = hashDateString('2025-06-15');
    expect(hash1).toBe(hash2);
  });

  it('returns different hashes for different dates', () => {
    const hash1 = hashDateString('2025-01-01');
    const hash2 = hashDateString('2025-01-02');
    expect(hash1).not.toBe(hash2);
  });
});

describe('getDailyMessage', () => {
  it('returns a message from the pool', () => {
    const messages = createMessages(5);
    const result = getDailyMessage(messages, new Date(2025, 0, 1));
    expect(messages).toContain(result);
  });

  it('throws if message pool is empty', () => {
    expect(() => getDailyMessage([], new Date())).toThrow(
      'Cannot get daily message from empty message pool'
    );
  });

  it('is deterministic — same date always returns same message', () => {
    const messages = createMessages(10);
    const date = new Date(2025, 5, 15);
    const first = getDailyMessage(messages, date);
    const second = getDailyMessage(messages, date);
    expect(first).toBe(second);
  });

  it('different dates can return different messages', () => {
    const messages = createMessages(100);
    const results = new Set<number>();
    for (let day = 1; day <= 30; day++) {
      results.add(getDailyMessage(messages, new Date(2025, 0, day)).id);
    }
    // With 100 messages and 30 days, we should see variety
    expect(results.size).toBeGreaterThan(1);
  });

  describe('with no date', () => {
    const NOW = new Date(2026, 8, 22, 12, 0, 0);

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(NOW);
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('defaults to today when no date provided', () => {
      const messages = createMessages(5);
      // NOW's message differs from the day before's, so a default other than
      // today can fail the assertion below.
      expect(getDailyMessage(messages, NOW)).not.toBe(
        getDailyMessage(messages, new Date(2026, 8, 21, 12, 0, 0))
      );
      expect(getDailyMessage(messages)).toBe(getDailyMessage(messages, NOW));
    });
  });
});

describe('getMessageForDate', () => {
  it("shows the same message for a date as that date's daily message", () => {
    const messages = createMessages(10);
    const date = new Date(2025, 3, 10);
    expect(getMessageForDate(messages, date)).toBe(getDailyMessage(messages, date));
  });
});

describe('getAvailableHistoryDays', () => {
  // Every case measures against one pinned instant: the window is a count of
  // whole days back from now, so a live clock would make each start date a
  // moving boundary.
  const NOW = new Date(2026, 8, 22, 12, 0, 0);

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns whole days since the couple start when less than 30', () => {
    const history: MessageHistory = { maxHistoryDays: 30 } as MessageHistory;
    const start = new Date(2026, 8, 12, 12, 0, 0).toISOString();

    expect(getAvailableHistoryDays(history, start)).toBe(10);
  });

  it('counts from the start instant, including its time of day', () => {
    // 9 days and 23 hours after an 18:00 start: nine whole days.
    vi.setSystemTime(new Date(2026, 8, 22, 17, 0, 0));

    const history: MessageHistory = { maxHistoryDays: 30 } as MessageHistory;
    const start = new Date(2026, 8, 12, 18, 0, 0).toISOString();

    expect(getAvailableHistoryDays(history, start)).toBe(9);
  });

  it('caps at 30 even if configured higher', () => {
    // 31 whole days before NOW: one past the cap.
    const start = new Date(2026, 7, 22, 12, 0, 0).toISOString();
    const history: MessageHistory = { maxHistoryDays: 100 } as MessageHistory;

    expect(getAvailableHistoryDays(history, start)).toBe(30);
  });

  it('uses configured max if less than 30 and less than days since start', () => {
    // 15 whole days before NOW: one past the configured 14.
    const start = new Date(2026, 8, 7, 12, 0, 0).toISOString();
    const history: MessageHistory = { maxHistoryDays: 14 } as MessageHistory;

    expect(getAvailableHistoryDays(history, start)).toBe(14);
  });

  it('defaults maxHistoryDays to 30 when undefined', () => {
    // 31 whole days before NOW: one past the default.
    const start = new Date(2026, 7, 22, 12, 0, 0).toISOString();

    expect(getAvailableHistoryDays({} as MessageHistory, start)).toBe(30);
  });

  it('never goes below zero for a start still in the future', () => {
    const nextWeek = new Date(2026, 8, 29, 12, 0, 0).toISOString();

    expect(getAvailableHistoryDays({ maxHistoryDays: 30 } as MessageHistory, nextWeek)).toBe(0);
  });

  // No start date (unlinked, not set yet, not loaded) and an unreadable one
  // cannot bound history, so only the configured cap (itself capped at 30)
  // applies — never NaN, which Math.min would propagate.
  it.each([
    ['not set', null],
    ['empty', ''],
    ['non-date text', 'not-a-date'],
  ])('falls back to the configured cap without a usable start (%s)', (_label, start) => {
    expect(getAvailableHistoryDays({ maxHistoryDays: 14 } as MessageHistory, start)).toBe(14);
    expect(getAvailableHistoryDays({ maxHistoryDays: 100 } as MessageHistory, start)).toBe(30);
    expect(getAvailableHistoryDays({} as MessageHistory, start)).toBe(30);
  });
});

describe('isNewDay', () => {
  // Pinned: "today" is read from the clock, so each timestamp sits on a known
  // side of local midnight. Only `Date` is faked.
  beforeEach(() => {
    vi.setSystemTime(new Date(2026, 8, 22, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns true when lastShownDate is null', () => {
    expect(isNewDay(null)).toBe(true);
  });

  it('returns false when lastShownDate is today', () => {
    expect(isNewDay(new Date(2026, 8, 22, 12).toISOString())).toBe(false);
    expect(isNewDay(new Date(2026, 8, 22, 0, 0, 0, 0).toISOString())).toBe(false);
  });

  it('returns true when lastShownDate is yesterday', () => {
    expect(isNewDay(new Date(2026, 8, 21, 12).toISOString())).toBe(true);
    expect(isNewDay(new Date(2026, 8, 21, 23, 59, 59, 999).toISOString())).toBe(true);
  });
});

describe('the built-in message list', () => {
  it('holds exactly 365 messages, as first start puts them on the device', async () => {
    // `loadDefaultMessages` is what `initializeApp` seeds a new device from.
    const messages = await loadDefaultMessages();

    expect(messages).toHaveLength(365);
  });
});
