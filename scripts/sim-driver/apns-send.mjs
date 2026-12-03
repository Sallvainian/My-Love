#!/usr/bin/env node
// Sends one push through Apple's sandbox push service to a simulator's (or a
// development install's) device token, for `sim sandbox-push` and
// `sim banner --sandbox`. `xcrun simctl push` hands a payload straight to the
// app and never starts a notification service extension; a push that comes
// from Apple does, so this is the only way to prove the extension on a
// simulator (story 16.5).
//
//   fnox exec -- node scripts/sim-driver/apns-send.mjs TOKEN FILE
//
// TOKEN is the device's push token (hex), FILE the payload (JSON with an aps
// object), sent as it is. Prints `apns 200` and exits 0, or
// `apns <status> <reason>` and exits 1; a network failure prints its message
// and exits 1; a bad argument or a missing variable exits 2.
//
// The signing key comes from the environment only (APNS_KEY_P8, APNS_KEY_ID,
// APNS_TEAM_ID, as `fnox exec --` fills them) and is never printed or written,
// nor is the provider token made from it. The host and topic are fixed: the
// sandbox, and the shell's bundle id. It builds the same ES256 provider token
// and sends the same headers as supabase/functions/send-push/apns.ts.

import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import http2 from 'node:http2';

const HOST = 'api.sandbox.push.apple.com';
const TOPIC = 'dev.sallvain.mylove';
const TIMEOUT_MS = 20_000;
const KEY_NAMES = ['APNS_KEY_P8', 'APNS_KEY_ID', 'APNS_TEAM_ID'];

function usage(message) {
  console.error(`apns-send: ${message}`);
  process.exit(2);
}

const [token, file, ...extra] = process.argv.slice(2);
if (!token || !file || extra.length) usage('usage: apns-send.mjs TOKEN FILE');
if (!/^[0-9a-fA-F]{64,200}$/.test(token)) usage('TOKEN is not a device push token (hex)');

const missing = KEY_NAMES.filter((name) => !(process.env[name] ?? '').trim());
if (missing.length) usage(`${missing.join(', ')} not set: run under fnox exec --`);

let body;
try {
  body = fs.readFileSync(file, 'utf8');
  JSON.parse(body);
} catch (error) {
  usage(`payload ${file}: ${error.message.replace(/\s+/g, ' ')}`);
}

const base64url = (value) => Buffer.from(value).toString('base64url');

/** `header.claims.signature`, signed ES256 with the raw r||s signature JWS wants. */
function providerToken() {
  const header = base64url(JSON.stringify({ alg: 'ES256', kid: process.env.APNS_KEY_ID.trim() }));
  const claims = base64url(
    JSON.stringify({ iss: process.env.APNS_TEAM_ID.trim(), iat: Math.floor(Date.now() / 1000) })
  );
  const signingInput = `${header}.${claims}`;
  const key = createPrivateKey(process.env.APNS_KEY_P8.trim());
  const signature = sign('sha256', Buffer.from(signingInput), { key, dsaEncoding: 'ieee-p1363' });
  return `${signingInput}.${base64url(signature)}`;
}

/** One POST; resolves `{ status, reason }`, rejects on a network failure. */
function send(authorization) {
  return new Promise((resolve, reject) => {
    const session = http2.connect(`https://${HOST}`);
    const fail = (error) => {
      session.destroy();
      reject(error);
    };
    session.on('error', fail);
    session.setTimeout(TIMEOUT_MS, () => fail(new Error(`no answer from ${HOST} in ${TIMEOUT_MS / 1000} s`)));
    const request = session.request({
      ':method': 'POST',
      ':path': `/3/device/${encodeURIComponent(token)}`,
      authorization,
      'apns-topic': TOPIC,
      'apns-push-type': 'alert',
      'apns-priority': '10',
      'content-type': 'application/json',
    });
    let status = 0;
    let text = '';
    request.setEncoding('utf8');
    request.on('response', (headers) => {
      status = Number(headers[':status']);
    });
    request.on('data', (chunk) => {
      text += chunk;
    });
    request.on('error', fail);
    request.on('end', () => {
      session.close();
      let reason = '';
      try {
        const parsed = JSON.parse(text);
        if (typeof parsed.reason === 'string') reason = parsed.reason;
      } catch {
        // An empty or non-JSON answer carries no reason.
      }
      resolve({ status, reason });
    });
    request.end(body);
  });
}

let authorization;
try {
  authorization = `bearer ${providerToken()}`;
} catch {
  // The error's own text can quote the key, so it is never printed.
  console.error('apns-send: APNS_KEY_P8 is not a signing key Node can read');
  process.exit(1);
}

try {
  const { status, reason } = await send(authorization);
  if (status === 200) {
    console.log('apns 200');
    process.exit(0);
  }
  console.log(`apns ${status}${reason ? ` ${reason}` : ''}`);
  process.exit(1);
} catch (error) {
  console.log(`apns-send: ${error.message}`);
  process.exit(1);
}
