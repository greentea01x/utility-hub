import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { once } from 'node:events';
import express from 'express';
import session from 'express-session';
import signature from 'cookie-signature';
import { errors } from '../../middleware/errors.js';
import { csrf } from '../../middleware/csrf.js';
import { residenceName } from '../../lib/presentation.js';

const secret = 'availability-test-session-secret';

async function withServer(app, run) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
  }
}

describe(
  'Database outage response safety without a database connection',
  { concurrency: false },
  () => {
    let authRoutes;
    let app;
    let sessionStore;
    let pool;
    const previousEnvironment = {};

    before(async () => {
      for (const key of ['DATABASE_URL', 'SESSION_SECRET', 'NODE_ENV'])
        previousEnvironment[key] = process.env[key];
      // These tests mock every database operation; never use a configured application database.
      process.env.DATABASE_URL = 'postgresql://test:test@127.0.0.1:1/availability_test';
      process.env.SESSION_SECRET = secret;
      process.env.NODE_ENV = 'test';
      ({ default: pool } = await import('../../db/pool.js'));
      ({ default: authRoutes } = await import('../../routes/auth.js'));
      ({ default: app, sessionStore } = await import('../../app.js'));
    });
    after(async () => {
      if (sessionStore) await sessionStore.close();
      if (pool) await pool.end();
      for (const [key, value] of Object.entries(previousEnvironment)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    it('forwards an error after headers are sent without attempting another response', () => {
      const original = new Error('late session-store failure');
      const response = new Proxy(
        { headersSent: true },
        {
          get(target, key) {
            if (key === 'headersSent') return target.headersSent;
            assert.fail(`Response must not be accessed after headers were sent: ${String(key)}`);
          },
        },
      );
      let forwarded;
      errors(original, { path: '/api/example' }, response, (error) => {
        forwarded = error;
      });
      assert.equal(forwarded, original);
    });

    it('finishes an already-started HTTP response and continues serving subsequent requests', async () => {
      const application = express();
      const original = new Error('late session-store failure');
      let forwarded;
      application.get('/api/late', (_req, res, next) => {
        res.writeHead(200, { 'content-type': 'text/plain' });
        res.write('response started');
        next(original);
      });
      application.get('/health', (_req, res) => res.json({ status: 'alive' }));
      application.use(errors);
      application.use((error, _req, res, _next) => {
        forwarded = error;
        res.end();
      });
      await withServer(application, async (baseURL) => {
        const response = await fetch(`${baseURL}/api/late`);
        assert.equal(response.status, 200);
        assert.equal(await response.text(), 'response started');
        assert.equal(forwarded, original);
        const health = await fetch(`${baseURL}/health`);
        assert.equal(health.status, 200);
        assert.deepEqual(await health.json(), { status: 'alive' });
      });
    });

    it('returns 503 instead of an unusable login form when the initial session save fails, then recovers', async () => {
      const store = new session.MemoryStore();
      const persist = store.set.bind(store);
      let unavailable = true;
      store.set = (id, value, callback) =>
        unavailable
          ? queueMicrotask(() => callback(new Error('private database diagnostic')))
          : persist(id, value, callback);
      const application = express();
      application.set('view engine', 'ejs');
      application.set('views', new URL('../../views', import.meta.url).pathname);
      application.use(session({ store, secret, resave: false, saveUninitialized: false }));
      application.use((_req, res, next) => {
        res.locals.residenceName = residenceName;
        next();
      });
      application.use(csrf);
      application.use(authRoutes);
      application.use(errors);
      await withServer(application, async (baseURL) => {
        const failed = await fetch(`${baseURL}/login`);
        assert.equal(failed.status, 503);
        const failurePage = await failed.text();
        assert.match(failurePage, /ฐานข้อมูล/);
        assert.doesNotMatch(failurePage, /<form|name="password"|private database diagnostic/);

        unavailable = false;
        const recovered = await fetch(`${baseURL}/login`);
        assert.equal(recovered.status, 200);
        const loginPage = await recovered.text();
        assert.match(loginPage, /name="username"/);
        assert.match(loginPage, /name="password"/);
        const token = loginPage.match(/name="_csrf" value="([^"]+)"/)?.[1];
        assert.ok(token);
        const sessions = await new Promise((resolve, reject) =>
          store.all((error, values) => (error ? reject(error) : resolve(values))),
        );
        assert.ok(Object.values(sessions).some((saved) => saved.csrfToken === token));
      });
    });

    it('serves both database health routes independently of a failed existing session lookup', async () => {
      const getSession = sessionStore.get;
      const query = pool.query;
      let sessionLookups = 0;
      let healthQueries = 0;
      sessionStore.get = (_id, callback) => {
        sessionLookups += 1;
        queueMicrotask(() => callback(new Error('private session lookup diagnostic')));
      };
      pool.query = async (sql) => {
        assert.equal(sql, 'SELECT 1');
        healthQueries += 1;
        throw new Error('private connection diagnostic');
      };
      const cookie = `connect.sid=${encodeURIComponent(`s:${signature.sign('unavailable-session', secret)}`)}`;
      try {
        await withServer(app, async (baseURL) => {
          const login = await fetch(`${baseURL}/login`, { headers: { cookie } });
          assert.equal(login.status, 503);
          assert.doesNotMatch(await login.text(), /<form|private session lookup diagnostic/);
          assert.equal(sessionLookups, 1);
          for (const path of ['/healthz', '/internal/healthz']) {
            const health = await fetch(`${baseURL}${path}`, { headers: { cookie } });
            assert.equal(health.status, 503);
            assert.equal((await health.json()).error.code, 'DB_UNAVAILABLE');
            assert.equal(health.headers.get('set-cookie'), null);
          }
          assert.equal(sessionLookups, 1);
          assert.equal(healthQueries, 2);
        });
      } finally {
        sessionStore.get = getSession;
        pool.query = query;
      }
    });
  },
);
