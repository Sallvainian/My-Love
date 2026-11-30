#!/usr/bin/env node
// PreToolUse (Write|Edit|MultiEdit|NotebookEdit): refuse hand edits to the two
// generated files, src/types/database.types.ts and mise.lock.
//
// npm run db:types rebuilds the types from the local database and mise writes
// its lock; both run as scripts, so this hook never sees them. Story 4.2 added
// a table's lines by hand (DW-374). Fails open: a payload this hook cannot
// read is let through, since a hook that blocks on its own bugs is worse than
// none.
'use strict';

function blockedPath(filePath) {
  const path = String(filePath).replace(/\\/g, '/');
  if (/(^|\/)src\/types\/database\.types\.ts$/.test(path)) return 'src/types/database.types.ts';
  if (/(^|\/)mise\.lock$/.test(path)) return 'mise.lock';
  return null;
}

function readPayload() {
  let raw = '';
  try {
    raw = require('fs').readFileSync(0, 'utf8');
  } catch {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function deny(reason) {
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason: reason,
      },
    })
  );
}

function main() {
  const payload = readPayload();
  const input = payload && payload.tool_input;
  const filePath = input && (input.file_path || input.notebook_path);
  if (typeof filePath !== 'string') return;
  const found = blockedPath(filePath);
  if (!found) return;
  deny(
    found === 'mise.lock'
      ? 'Blocked a hand edit to mise.lock: mise generates it. Change .mise.toml and let mise rewrite the lock.'
      : 'Blocked a hand edit to src/types/database.types.ts: it is generated. Run npm run db:types against a local stack with every migration applied; if that does not reproduce the committed file, stop and ask.'
  );
}

if (require.main === module) main();
module.exports = { blockedPath };
