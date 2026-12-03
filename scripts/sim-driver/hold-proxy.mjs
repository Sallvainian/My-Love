#!/usr/bin/env node
// A forwarder in front of the local Supabase stack that can hold the couple's
// streak read, so a simulator check can look at the shell while that read has
// not answered yet (check-pushed-streak.zsh: the dock fire must already be
// orange from the push alone).
//
//   node scripts/sim-driver/hold-proxy.mjs --port 54390 --hold-file /path/to/flag
//       [--target http://127.0.0.1:54321]
//
// Every HTTP request and WebSocket (Realtime) goes straight on to the target.
// The one exception: while the flag file exists, a POST to
// /rest/v1/rpc/get_couple_streak waits, and goes on once the file is removed
// (or is dropped when the app closes the connection). Nothing is answered
// here and nothing is changed. Each held request prints `hold N` when it
// starts waiting and `release N` (or `dropped N`) when it stops, so a check can
// see that a read really was waiting.
//
// Local only: it listens on 127.0.0.1 and refuses a target that is not
// 127.0.0.1 or localhost. A shell built with SIM_SUPABASE_URL=http://127.0.0.1:PORT
// talks to the stack through it (`sim` accepts that URL for build and signin).

import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';

const HELD_PATH = '/rest/v1/rpc/get_couple_streak';
const POLL_MS = 50;

function fail(message) {
  console.error(`hold-proxy: ${message}`);
  process.exit(2);
}

const options = { target: 'http://127.0.0.1:54321' };
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 2) {
  const name = argv[i];
  const value = argv[i + 1];
  if (!['--port', '--hold-file', '--target'].includes(name) || value === undefined) {
    fail('usage: hold-proxy.mjs --port N --hold-file PATH [--target URL]');
  }
  options[name.slice(2)] = value;
}
const port = Number(options.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) fail('--port takes a port number');
if (!options['hold-file']) fail('--hold-file is required');
const holdFile = options['hold-file'];
const target = new URL(options.target);
if (target.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(target.hostname)) {
  fail(`refusing ${options.target}: the proxy forwards to the local stack only`);
}
const targetPort = Number(target.port || 80);
const targetHost = `${target.hostname}:${targetPort}`;

let held = 0;

/** Resolves true once the flag file is gone, or false when the client went away first. */
function released(req) {
  return new Promise((resolve) => {
    const timer = setInterval(() => {
      if (req.destroyed) {
        clearInterval(timer);
        resolve(false);
      } else if (!fs.existsSync(holdFile)) {
        clearInterval(timer);
        resolve(true);
      }
    }, POLL_MS);
  });
}

const server = http.createServer(async (req, res) => {
  const path = (req.url ?? '').split('?')[0];
  if (req.method === 'POST' && path === HELD_PATH && fs.existsSync(holdFile)) {
    const id = ++held;
    console.log(`hold ${id}`);
    const goOn = await released(req);
    console.log(`${goOn ? 'release' : 'dropped'} ${id}`);
    if (!goOn) return;
  }
  const upstream = http.request(
    {
      host: target.hostname,
      port: targetPort,
      method: req.method,
      path: req.url,
      headers: { ...req.headers, host: targetHost },
    },
    (answer) => {
      res.writeHead(answer.statusCode ?? 502, answer.statusMessage, answer.headers);
      answer.pipe(res);
    }
  );
  upstream.on('error', (error) => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'text/plain' });
    res.end(`hold-proxy: ${error.message}`);
  });
  res.on('close', () => upstream.destroy());
  req.pipe(upstream);
});

// Realtime: the upgrade request is replayed to the target and the two sockets joined.
server.on('upgrade', (req, socket, head) => {
  const upstream = net.connect(targetPort, target.hostname, () => {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (let i = 0; i < req.rawHeaders.length; i += 2) {
      const name = req.rawHeaders[i];
      lines.push(`${name}: ${name.toLowerCase() === 'host' ? targetHost : req.rawHeaders[i + 1]}`);
    }
    upstream.write(`${lines.join('\r\n')}\r\n\r\n`);
    if (head.length) upstream.write(head);
    socket.pipe(upstream);
    upstream.pipe(socket);
  });
  upstream.on('error', () => socket.destroy());
  socket.on('error', () => upstream.destroy());
  upstream.on('close', () => socket.destroy());
  socket.on('close', () => upstream.destroy());
});

server.on('error', (error) => fail(error.message));
server.listen(port, '127.0.0.1', () => {
  console.log(`listening on http://127.0.0.1:${port}, forwarding to ${target.origin}, holding while ${holdFile} exists`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close();
    process.exit(0);
  });
}
