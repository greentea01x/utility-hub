import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import express from 'express';
import session from 'express-session';
import signature from 'cookie-signature';
import { createRequireAuth, requirePageAccess, requireRole } from '../../middleware/auth.js';
import { errors } from '../../middleware/errors.js';

const operator = (changes = {}) => ({
  id: '1',
  username: 'operator-test',
  display_name: 'Current name',
  role: 'admin',
  status: 'Active',
  ...changes,
});
const cached = () => ({ id: '1', username: 'old-name', displayName: 'Old name', role: 'admin' });

test('operator authorization ignores resident identity and rejects malformed cached users without a database lookup', async () => {
  const auth = createRequireAuth({ loadUser: async () => assert.fail('No valid operator ID') });
  for (const user of [undefined, {}, { id: 'invalid' }, { id: 0 }]) {
    const resident = { lineUserId: 'separate-resident-identity' };
    const req = { session: { user, resident } };
    let error;
    await auth(req, {}, (value) => {
      error = value;
    });
    assert.equal(error.status, 401);
    assert.equal(error.code, 'AUTH_REQUIRED');
    assert.equal(req.session.user, undefined);
    assert.equal(req.session.resident, resident);
  }
});

test('operator role and display identity refresh before page and role guards execute', async () => {
  const req = { session: { user: cached() }, path: '/tenants', method: 'GET' };
  const auth = createRequireAuth({ loadUser: async () => operator({ role: 'staff' }) });
  let error;
  await auth(req, {}, (value) => {
    error = value;
  });
  assert.equal(error, undefined);
  assert.deepEqual(req.session.user, {
    id: '1',
    username: 'operator-test',
    displayName: 'Current name',
    role: 'staff',
  });
  requirePageAccess(req, { locals: {} }, (value) => {
    error = value;
  });
  assert.equal(error.code, 'ROLE_FORBIDDEN');
  requireRole('admin')(req, {}, (value) => {
    error = value;
  });
  assert.equal(error.code, 'ROLE_FORBIDDEN');
});

test('disabled, deleted, mismatched or invalid-role operators lose cached authorization', async () => {
  for (const user of [
    null,
    operator({ status: 'Inactive' }),
    operator({ id: '2' }),
    operator({ role: 'unknown' }),
  ]) {
    const req = { session: { user: cached() } };
    const auth = createRequireAuth({ loadUser: async () => user });
    let error;
    await auth(req, {}, (value) => {
      error = value;
    });
    assert.equal(error.status, 401);
    assert.equal(req.session.user, undefined);
  }
});

test('operator lookup failure denies access without exposing private database diagnostics', async () => {
  const auth = createRequireAuth({
    loadUser: async () => {
      throw new Error('private database details');
    },
  });
  let error;
  await auth({ session: { user: cached() } }, {}, (value) => {
    error = value;
  });
  assert.equal(error.status, 503);
  assert.equal(error.code, 'DB_UNAVAILABLE');
  assert.doesNotMatch(error.message, /private database details/);
});

test('disabled operator removal persists across HTTP requests with existing API and HTML responses', async () => {
  const secret = 'operator-session-test-secret';
  const store = new session.MemoryStore();
  const sid = 'operator-session-test';
  await new Promise((resolve, reject) =>
    store.set(
      sid,
      {
        cookie: {
          originalMaxAge: 3600000,
          expires: new Date(Date.now() + 3600000).toISOString(),
          httpOnly: true,
          path: '/',
        },
        user: cached(),
      },
      (error) => (error ? reject(error) : resolve()),
    ),
  );
  let active = true;
  let calls = 0;
  const app = express();
  app.use(session({ store, secret, resave: false, saveUninitialized: false }));
  app.use(
    createRequireAuth({
      loadUser: async () => {
        calls += 1;
        return operator({ status: active ? 'Active' : 'Inactive' });
      },
    }),
  );
  app.get('/api/protected', (req, res) => res.json({ username: req.session.user.username }));
  app.get('/protected', (_req, res) => res.send('Protected page'));
  app.use(errors);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  const cookie = `connect.sid=${encodeURIComponent(`s:${signature.sign(sid, secret)}`)}`;
  try {
    const allowed = await fetch(base + '/api/protected', {
      headers: { cookie },
      redirect: 'manual',
    });
    assert.equal(allowed.status, 200);
    assert.deepEqual(await allowed.json(), { username: 'operator-test' });
    active = false;
    const denied = await fetch(base + '/api/protected', {
      headers: { cookie },
      redirect: 'manual',
    });
    assert.equal(denied.status, 401);
    assert.equal((await denied.json()).error.code, 'AUTH_REQUIRED');
    const persisted = await new Promise((resolve, reject) =>
      store.get(sid, (error, saved) => (error ? reject(error) : resolve(saved))),
    );
    assert.equal(persisted.user, undefined);
    const page = await fetch(base + '/protected', { headers: { cookie }, redirect: 'manual' });
    assert.equal(page.status, 302);
    assert.equal(page.headers.get('location'), '/login');
    assert.equal(calls, 2, 'Cleared sessions should not repeat operator lookups');
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
