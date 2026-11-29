/**
 * Date-reminder parity: the bell's server-written date-reminder lines say what
 * the phone's local notifications say, on the same moments.
 *
 * The phone plans its local notifications with `planDateReminders`
 * (src/services/dateReminders.ts); the server's date-reminder-lines job plans
 * the bell's lines with `plan_date_reminder_lines` (migration
 * 20261129030000). This spec runs one set of fixture dates through both and
 * compares the (text, due time) lists:
 *
 * - the phone side imports the real module in a page of the Vite dev server,
 *   whose browser runs in the zone under test, and plans at local midnight of
 *   each planning day, keeping what fires in the next `HORIZON_DAYS` days;
 * - the server side asks the planner, through the service role, for each day
 *   of that window in the same zone.
 *
 * The fixtures cover every kind of date (an event, anniversaries with and
 * without a server id, the couple's start, the wedding, both birthdays), the
 * "In a month", "In a week", "Tomorrow" and "Today" rules, a birthday's age, a
 * 29 February birthday and anniversary, the wedding before and after it has
 * passed, a Remind me switched off, month-end clamping (31 March's month
 * reminder on 28 February) and a daylight-saving change; two zones put the
 * start on different calendar dates. Nothing is written: the planner is pure.
 */
import type { Page } from '@playwright/test';
import { test, expect } from '../../support/merged-fixtures';
import type { TypedSupabaseClient } from '../../support/factories';

/** How far ahead each plan is compared: no date recurs twice inside it. */
const HORIZON_DAYS = 62;

/** The planning days, each planned from its local midnight. */
const PLAN_DAYS = ['2031-01-05', '2031-02-01', '2031-02-19', '2031-03-01', '2031-03-09', '2032-01-25'];

const CONCERT_ID = '0b7e5d2a-1c3f-4a6b-9d8e-000000000002';

/** One couple's dates, in the shapes both planners read. */
const FIXTURE = {
  events: [
    { id: '0b7e5d2a-1c3f-4a6b-9d8e-000000000001', label: 'Trip', date: '2031-03-31' },
    // Remind me off: only "Tomorrow".
    { id: CONCERT_ID, label: 'Concert', date: '2031-02-10' },
    { id: '0b7e5d2a-1c3f-4a6b-9d8e-000000000003', label: 'Dinner', date: '2031-01-20' },
  ],
  anniversaries: [
    { id: '0b7e5d2a-1c3f-4a6b-9d8e-000000000011', label: 'First date', date: '2019-02-14' },
    { id: '0b7e5d2a-1c3f-4a6b-9d8e-000000000012', label: 'Leap day', date: '2016-02-29' },
    // Not yet on the server: no key, so no month or week reminder.
    { id: null, label: 'Draft anniversary', date: '2018-03-03' },
  ],
  // 19:30 on 30 January in Los Angeles, 12:30 on 31 January in Tokyo.
  relationshipStart: '2020-01-31T03:30:00.000Z',
  weddingDate: '2031-02-20',
  ownBirthday: { name: null, birthday: '1995-03-05' },
  partnerBirthday: { name: 'Jessie', birthday: '1996-02-29' },
  remindersOff: [`event:${CONCERT_ID}`, 'partner-birthday'],
};

type Fixture = typeof FIXTURE;
interface Line {
  text: string;
  dueAt: string;
}

/** `YYYY-MM-DD` moved by `days` calendar days. */
function addDays(isoDate: string, days: number): string {
  const day = new Date(`${isoDate}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

const byMoment = (a: Line, b: Line) =>
  a.dueAt === b.dueAt ? (a.text < b.text ? -1 : a.text > b.text ? 1 : 0) : a.dueAt < b.dueAt ? -1 : 1;

/** What the phone schedules at local midnight of `planDay`, firing before the horizon. */
async function phonePlan(page: Page, fixture: Fixture, planDay: string): Promise<Line[]> {
  return page.evaluate(
    async ({ fixture, planDay, horizonDays }) => {
      // The dev server serves the module itself; a string keeps the import out
      // of the test file's own module graph.
      const load = new Function('path', 'return import(path)') as (
        path: string
      ) => Promise<typeof import('../../../src/services/dateReminders')>;
      const reminders = await load('/src/services/dateReminders.ts');
      const localDay = (iso: string) => {
        const [y, m, d] = iso.split('-').map(Number);
        return new Date(y, m - 1, d);
      };
      const sources = {
        events: fixture.events.map((e) => ({ id: e.id, label: e.label, date: localDay(e.date) })),
        anniversaries: fixture.anniversaries.map((a) => ({
          label: a.label,
          date: a.date,
          ...(a.id ? { serverId: a.id } : {}),
        })),
        relationshipStart: fixture.relationshipStart,
        weddingDate: fixture.weddingDate,
        ownBirthday: fixture.ownBirthday,
        partnerBirthday: fixture.partnerBirthday,
      };
      const dates = { ...sources, marks: reminders.remindedKeys(sources, fixture.remindersOff), remindersOn: true };
      const now = localDay(planDay);
      const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + horizonDays);
      return reminders
        .planDateReminders(dates, now)
        .filter((r) => r.fireAt.getTime() < end.getTime())
        .map((r) => ({ text: r.text, dueAt: r.fireAt.toISOString() }));
    },
    { fixture, planDay, horizonDays: HORIZON_DAYS }
  );
}

/** What the server writes for each day of the same window in `zone`. */
async function serverPlan(supabaseAdmin: TypedSupabaseClient, fixture: Fixture, planDay: string, zone: string) {
  const dates = {
    events: fixture.events,
    anniversaries: fixture.anniversaries,
    relationship_start: fixture.relationshipStart,
    wedding_date: fixture.weddingDate,
    own_birthday: fixture.ownBirthday,
    partner_birthday: fixture.partnerBirthday,
    reminders_off: fixture.remindersOff,
  };
  const days = Array.from({ length: HORIZON_DAYS }, (_, offset) => addDays(planDay, offset));
  const answers = await Promise.all(
    days.map((day) => supabaseAdmin.rpc('plan_date_reminder_lines', { p_dates: dates, p_day: day, p_zone: zone }))
  );
  return answers.flatMap(({ data, error }) => {
    expect(error).toBeNull();
    return (data ?? []).map((row) => ({ text: row.line_text, dueAt: new Date(row.due_at).toISOString() }));
  });
}

for (const zone of ['America/Los_Angeles', 'Asia/Tokyo']) {
  test.describe(`Date-reminder parity in ${zone}`, () => {
    test.use({ authSessionEnabled: false, timezoneId: zone });

    test(`[P1] the server's lines match the phone's local notifications in ${zone}`, async ({
      page,
      supabaseAdmin,
    }) => {
      // GIVEN: a page of the dev server, its browser in the zone under test.
      await page.goto('/');

      const seen = new Set<string>();
      for (const planDay of PLAN_DAYS) {
        // WHEN: both plan the fixture dates from that day's local midnight.
        const phone = (await phonePlan(page, FIXTURE, planDay)).sort(byMoment);
        const server = (await serverPlan(supabaseAdmin, FIXTURE, planDay, zone)).sort(byMoment);

        // THEN: the same texts at the same moments.
        expect(server, `planned from ${planDay}`).toEqual(phone);
        for (const line of phone) seen.add(line.text);
      }

      // AND: the fixtures reached every rule they are meant to cover.
      expect([...seen]).toEqual(
        expect.arrayContaining([
          'In a month: Trip',
          'In a week: Trip',
          'Tomorrow: Trip',
          'Tomorrow: Concert',
          'Tomorrow: Dinner',
          'In a month: First date',
          'Today: First date',
          'Today: Leap day',
          'Tomorrow: Draft anniversary',
          'Today: Draft anniversary',
          'Today: Wedding day',
          'In a week: Wedding day',
          'Tomorrow: Wedding anniversary',
          'In a month: You turn 36',
          'Today: You turn 36',
          'Tomorrow: Jessie turns 35',
          'Today: Jessie turns 35',
          'Tomorrow: Our anniversary',
        ])
      );
      for (const absent of ['Today: Trip', 'In a week: Concert', 'In a week: Jessie turns 35', 'In a week: Draft anniversary']) {
        expect(seen.has(absent), absent).toBe(false);
      }
    });
  });
}
