import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createLoginLimiter } from '../../middleware/login-limit.js';

async function withLoginServer(run) {
  const app = express();
  app.use('/login', createLoginLimiter());
  app.get('/login', (_req, res) => res.status(200).send('Login form'));
  app.post('/login', (req, res) => {
    // Exercise the actual auth route's response contract without a database:
    // failed credentials render HTTP 200; valid credentials redirect with 302.
    if (req.query.valid === '1') return res.redirect('/dashboard');
    return res.status(200).send('Invalid credentials');
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  const send = async (path = '/login', method = 'POST') => {
    const response = await fetch(base + path, { method, redirect: 'manual' });
    await response.text();
    return response;
  };
  try {
    await run(send);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('login limiter blocks the eleventh failed password even though failures return HTTP 200', async () => {
  await withLoginServer(async (send) => {
    for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await send()).status, 200);
    const limited = await send();
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));
  });
});

test('viewing the login form never consumes password attempts', async () => {
  await withLoginServer(async (send) => {
    for (let attempt = 0; attempt < 15; attempt += 1)
      assert.equal((await send('/login', 'GET')).status, 200);
    assert.equal((await send()).status, 200);
  });
});

test('normal successful logins remain available and do not consume failed-attempt quota', async () => {
  await withLoginServer(async (send) => {
    for (let attempt = 0; attempt < 15; attempt += 1) {
      const success = await send('/login?valid=1');
      assert.equal(success.status, 302);
      assert.equal(success.headers.get('location'), '/dashboard');
    }
    for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 429);
  });
});
