import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createDatabaseFixture, createHttpClient } from '../helpers/database.js';

describe(
  'Stale login forms',
  { skip: !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL' },
  () => {
    let db;
    before(async () => {
      db = await createDatabaseFixture();
      await db.pool.query(
        "INSERT INTO users (username, display_name, password_hash, role) VALUES ('staff', 'Staff', $1, 'staff')",
        [db.passwordHash],
      );
    });
    after(async () => {
      if (db) await db.close();
    });

    for (const [username, home] of [
      ['admin', '/dashboard'],
      ['staff', '/readings'],
    ]) {
      it(`requires a current token and resumes the ${username} session after sign-in`, async () => {
        const old = createHttpClient(db.baseURL);
        const page = await old.request('/login');
        assert.equal(page.headers.get('cache-control'), 'no-store');
        assert.ok(old.token);

        const browser = createHttpClient(db.baseURL);
        const submit = (_csrf) =>
          browser.request('/login', {
            method: 'POST',
            csrf: false,
            body: { username, password: db.password, _csrf },
          });
        const stale = await submit(old.token);
        assert.equal(stale.status, 303);
        assert.equal(stale.headers.get('location'), '/login?expired=1');
        assert.equal((await browser.request(home)).headers.get('location'), '/login');

        const refresh = await browser.request('/login/session');
        assert.equal(refresh.headers.get('cache-control'), 'no-store');
        assert.ok(refresh.json.csrfToken);
        assert.notEqual(refresh.json.csrfToken, old.token);
        const login = await submit(refresh.json.csrfToken);
        assert.equal(login.status, 302);
        assert.equal(login.headers.get('location'), home);

        assert.equal((await browser.request('/login')).headers.get('location'), home);
        assert.deepEqual((await browser.request('/login/session')).json, { redirectTo: home });
        const replay = await submit(refresh.json.csrfToken);
        assert.equal(replay.status, 303);
        assert.equal(replay.headers.get('location'), home);
      });
    }
  },
);
