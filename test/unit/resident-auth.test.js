import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import session from 'express-session';
import { csrf } from '../../middleware/csrf.js';
import { residentConfig, verifyLineIdToken } from '../../services/line-identity.js';
import { createResidentRouter } from '../../routes/resident.js';
import { AppError } from '../../lib/errors.js';

const now = 1800000000000;
const channelId = '1234567890';
const lineUserId = `U${'a'.repeat(32)}`;
const token = 'raw-token-kept-server-side-only';
const claims = { sub: lineUserId, aud: channelId, iss: 'https://access.line.me', exp: now / 1000 + 7200, iat: now / 1000 - 60 };
const configuration = { enabled: true, liffId: `${channelId}-demo`, channelId };

test('resident configuration fails closed without public HTTPS and LINE IDs', () => {
  for (const PUBLIC_BASE_URL of ['', 'http://example.com', 'https://localhost', 'https://example.com/path', 'https://example.com/?secret=x', 'https://u:p@example.com'])
    assert.equal(residentConfig({ PUBLIC_BASE_URL, LIFF_ID: '1234567890-demo', LINE_LOGIN_CHANNEL_ID: channelId }).enabled, false);
  assert.equal(residentConfig({ PUBLIC_BASE_URL: 'https://example.com', LIFF_ID: '1234567890-demo', LINE_LOGIN_CHANNEL_ID: channelId }).enabled, true);
  assert.equal(residentConfig({}).enabled, false);
});

test('ID token verification sends raw token only to LINE and caps resident session lifetime', async () => {
  const result = await verifyLineIdToken(token, { channelId, now, fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.line.me/oauth2/v2.1/verify');
    assert.equal(options.method, 'POST');
    assert.equal(options.body.get('id_token'), token);
    assert.equal(options.body.get('client_id'), channelId);
    assert.equal(options.redirect, 'error');
    return Response.json(claims);
  } });
  assert.deepEqual(result, { lineUserId, expiresAt: now + 3600000 });
});

test('rejects invalid audience, issuer, subject, expired or future claims', async () => {
  for (const bad of [{ aud: 'OTHER' }, { iss: 'https://attacker.invalid' }, { sub: 'room-26/01' }, { exp: now / 1000 }, { iat: now / 1000 + 61 }, { exp: '999999999999' }])
    await assert.rejects(verifyLineIdToken(token, { channelId, now, fetchImpl: async () => Response.json({ ...claims, ...bad }) }), { code: 'LINE_TOKEN_INVALID' });
  await assert.rejects(verifyLineIdToken(token, { channelId, now, fetchImpl: async () => new Response('denied', { status: 400 }) }), { status: 401 });
  await assert.rejects(verifyLineIdToken(token, { channelId, now, fetchImpl: async () => { throw new Error('network'); } }), { status: 503 });
});

test('resident HTTP flow enforces CSRF, verified identity, scope and revocation without exposing tokens', async (t) => {
  const app = express();
  let enabled = true, linked = true, verified = 0;
  const loaded = [];
  app.use(express.json());
  app.use(session({ secret: 'isolated-unit-test-secret', resave: false, saveUninitialized: false }));
  app.use(csrf);
  app.use('/api/resident', createResidentRouter({
    config: () => ({ ...configuration, enabled }),
    verify: async value => { verified++; assert.equal(value, token); return { lineUserId, expiresAt: Date.now() + 3600000 }; },
    load: async id => { loaded.push(id); if (!linked) throw new AppError(403, 'NOT_LINKED', 'not linked'); return { resident: { room: '26/01' }, bills: [] }; },
  }));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ error: { code: error.code } }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '', csrfToken = '';
  async function request(path, { method = 'GET', body, withCsrf = true } = {}) {
    const response = await fetch(base + '/api/resident' + path, { method,
      headers: { cookie, 'content-type': 'application/json', ...(withCsrf ? { 'x-csrf-token': csrfToken } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    const setCookie = response.headers.getSetCookie()[0];
    if (setCookie) cookie = setCookie.split(';')[0];
    const result = await response.json();
    if (result.csrfToken) csrfToken = result.csrfToken;
    return { response, result };
  }
  assert.equal((await request('/data')).response.status, 401);
  await request('/config');
  const previousCookie = cookie, previousCsrf = csrfToken;
  assert.equal((await request('/session', { method: 'POST', body: { idToken: token }, withCsrf: false })).response.status, 403);
  assert.equal(verified, 0);
  const login = await request('/session', { method: 'POST', body: { idToken: token, lineUserId: 'attacker', roomId: '2' } });
  assert.equal(login.response.status, 200);
  assert.equal(login.result.linked, true);
  assert.notEqual(cookie, previousCookie);
  assert.notEqual(csrfToken, previousCsrf);
  const data = await request('/data?roomId=2&lineUserId=attacker');
  assert.equal(data.response.headers.get('cache-control'), 'no-store, private');
  assert.equal(data.result.resident.room, '26/01');
  assert.ok(loaded.every(id => id === lineUserId));
  assert.equal(JSON.stringify(data.result).includes(token), false);
  linked = false;
  assert.equal((await request('/data')).response.status, 403);
  enabled = false;
  assert.equal((await request('/config')).result.enabled, false);
  assert.equal((await request('/data')).response.status, 503);
});
