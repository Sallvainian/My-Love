#!/usr/bin/env node
// PreToolUse (Bash): refuse `supabase db reset` and `supabase stop`.
//
// Every worktree, loop run and session on this Mac shares one local Supabase
// stack, and a reset deletes the E2E worker accounts the other runs use (story
// 12.1's builder reset it twice mid-run, 2026-11-29). The owner runs either one
// by hand when it is needed. Fails open: a payload this hook cannot read is let
// through, since a hook that blocks on its own bugs is worse than none.
'use strict';

const WRAPPERS = new Set(['npx', 'mise', 'fnox', 'exec', 'x', '--', 'sudo', 'time', 'command', 'env', 'nice']);

function blockedIn(command) {
  for (const segment of command.split(/\n|;|&&|\|\||\|/)) {
    const tokens = segment.trim().split(/\s+/).filter(Boolean);
    let i = 0;
    while (i < tokens.length && (WRAPPERS.has(tokens[i]) || /^[A-Za-z_][A-Za-z0-9_]*=/.test(tokens[i]))) i += 1;
    const head = tokens[i] ? tokens[i].split('/').pop() : '';
    const rest = tokens.slice(i + 1);
    if (head === 'npm' && rest.includes('supabase:down')) return 'npm run supabase:down';
    if (head !== 'supabase') continue;
    const words = rest.filter((token) => !token.startsWith('-'));
    if (words.includes('stop')) return 'supabase stop';
    for (let j = 0; j + 1 < words.length; j += 1) {
      if (words[j] === 'db' && words[j + 1] === 'reset') return 'supabase db reset';
    }
  }
  return null;
}

function main() {
  let raw = '';
  try {
    raw = require('fs').readFileSync(0, 'utf8');
  } catch {
    return;
  }
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return;
  }
  const command = payload && payload.tool_input && payload.tool_input.command;
  if (typeof command !== 'string') return;
  const found = blockedIn(command);
  if (!found) return;
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'PreToolUse',
        permissionDecision: 'deny',
        permissionDecisionReason:
          `Blocked ${found}: every worktree, loop run and session on this Mac shares the one local Supabase stack, and a reset or stop takes it from all of them (a reset also deletes the E2E worker accounts). Apply a new migration with \`supabase migration up\` instead. If the stack really needs a reset, stop and tell the owner, who runs it by hand.`,
      },
    })
  );
}

if (require.main === module) main();
module.exports = { blockedIn };
