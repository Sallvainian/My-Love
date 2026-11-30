#!/usr/bin/env node
// PreToolUse (Bash): refuse `prettier --write` (or `-w`) on anything.
//
// Prettier formats only the lines a person edits, in the editor's
// modifications mode; most files predate it, so formatting a whole file
// rewrites code nobody touched. Reviewers told builders not to run it twice in
// the week of 2026-11-23. Fails open: a payload this hook cannot read is let
// through, since a hook that blocks on its own bugs is worse than none.
'use strict';

const WRAPPERS = new Set(['npx', 'mise', 'fnox', 'exec', 'x', '--', 'sudo', 'time', 'command', 'env', 'nice']);
const RUNNERS = new Set(['npm', 'pnpm', 'yarn', 'bun', 'bunx', 'dlx']);

function blockedIn(command) {
  for (const segment of command.split(/\n|;|&&|\|\||\|/)) {
    const tokens = segment.trim().split(/\s+/).filter(Boolean);
    let i = 0;
    while (i < tokens.length && (WRAPPERS.has(tokens[i]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]))) i += 1;
    let head = tokens[i] ? tokens[i].split('/').pop() : '';
    let rest = tokens.slice(i + 1);
    if (RUNNERS.has(head)) {
      const at = rest.findIndex((token) => token.split('/').pop() === 'prettier');
      if (at === -1) continue;
      head = 'prettier';
      rest = rest.slice(at + 1);
    }
    if (head !== 'prettier') continue;
    if (rest.some((token) => token === '--write' || token.startsWith('--write=') || token === '-w')) {
      return 'prettier --write';
    }
  }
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
  const command = payload && payload.tool_input && payload.tool_input.command;
  if (typeof command !== 'string') return;
  if (!blockedIn(command)) return;
  deny(
    'Blocked prettier --write: most files here predate Prettier, so it rewrites code nobody touched. Match the surrounding style by hand, wrapping at the 100 columns .prettierrc.json sets.'
  );
}

if (require.main === module) main();
module.exports = { blockedIn };
