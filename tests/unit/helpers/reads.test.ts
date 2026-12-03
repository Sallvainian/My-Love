import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { READ_ONLY_RPCS, isReadOnlyRpc } from '../../support/helpers/reads';

/** Every RPC name app code calls: `.rpc('name'` in `src`, tests left out. */
function rpcsCalledBySrc(): string[] {
  const names = new Set<string>();
  for (const entry of readdirSync('src', { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
    const file = join(entry.parentPath, entry.name);
    if (/__tests__|\.test\./.test(file)) continue;
    for (const [, name] of readFileSync(file, 'utf8').matchAll(/\.rpc\(\s*'(\w+)'/g)) {
      names.add(name);
    }
  }
  return [...names].sort();
}

/** An RPC that reads by its name: every one the app has starts with one of these. */
const READS_BY_NAME = /^(get|find)_/;

describe('READ_ONLY_RPCS', () => {
  it('is exactly the read RPCs the app calls, so a watch for writes skips each of them', () => {
    const called = rpcsCalledBySrc();
    expect(called.length).toBeGreaterThan(10);
    expect([...READ_ONLY_RPCS].sort()).toEqual(called.filter((name) => READS_BY_NAME.test(name)));
  });

  it("matches a read RPC's request path and nothing else", () => {
    expect(isReadOnlyRpc('/rest/v1/rpc/get_notification_lines')).toBe(true);
    expect(isReadOnlyRpc('/rest/v1/rpc/get_my_pending_partner_requests')).toBe(true);
    expect(isReadOnlyRpc('/rest/v1/rpc/mark_notifications_read')).toBe(false);
    expect(isReadOnlyRpc('/rest/v1/rpc/submit_daily_pick')).toBe(false);
    expect(isReadOnlyRpc('/rest/v1/rpc/get_notification_lines_v2')).toBe(false);
    expect(isReadOnlyRpc('/rest/v1/love_notes')).toBe(false);
  });
});
