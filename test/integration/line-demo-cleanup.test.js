import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createDatabaseFixture, createHttpClient } from '../helpers/database.js';

describe(
  'Cleanup of seeded LINE demo bindings',
  {
    skip: !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL',
    concurrency: false,
    timeout: 120000,
  },
  () => {
    let db, migration, loadResidentData;

    before(async () => {
      migration = await readFile(
        new URL('../../db/migrations/007-clear-demo-line-bindings.sql', import.meta.url),
        'utf8',
      );
      db = await createDatabaseFixture();
      ({ loadResidentData } = await import('../../services/resident.js'));
    });
    beforeEach(async () => {
      await db.reset();
    });
    after(async () => {
      if (db) await db.close();
    });

    async function signIn() {
      const browser = createHttpClient(db.baseURL);
      await browser.request('/login');
      const result = await browser.request('/login', {
        method: 'POST',
        body: { username: 'admin', password: db.password },
      });
      assert.equal(result.status, 302);
      assert.equal((await browser.request('/tenants')).status, 200);
      return browser;
    }

    it('seeds every resident unlinked and exposes the link-code action in the office UI', async () => {
      const { rows } = await db.pool.query(`SELECT count(*)::int AS total,
        count(line_user_id)::int AS linked, count(line_linked_at)::int AS linked_dates
        FROM tenants`);
      assert.deepEqual(rows[0], { total: 67, linked: 0, linked_dates: 0 });

      const admin = await signIn();
      const page = await admin.request('/tenants');
      assert.equal(page.status, 200);
      assert.doesNotMatch(page.text, /ผูก LINE แล้ว/);
      assert.equal((page.text.match(/data-line-link-form/g) ?? []).length, 67);
    });

    it('clears only exact demo placeholders and preserves genuine bindings, timestamps and tenant data', async () => {
      const replacements = [
        [1, 'U-demo-001'],
        [2, 'U-demo-054'],
        [3, 'U-demo-999'],
        [4, `U${'1'.repeat(32)}`],
        [5, `U${'a'.repeat(32)}`],
        [6, 'U-demo-01'],
        [7, 'U-demo-0001'],
        [8, 'U-demo-001-suffix'],
        [9, 'u-demo-001'],
        [10, 'U-demo-ABC'],
        [11, null],
      ];
      for (const [id, lineUserId] of replacements) {
        await db.pool.query(
          `UPDATE tenants SET line_user_id = $1,
            line_linked_at = TIMESTAMPTZ '2026-01-01 09:00:00+07',
            updated_at = TIMESTAMPTZ '2026-01-02 09:00:00+07' WHERE id = $2`,
          [lineUserId, id],
        );
      }
      const beforeRows = (await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows;

      assert.equal((await db.pool.query(migration)).rowCount, 3);

      const afterRows = (await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows;
      assert.equal(afterRows.length, beforeRows.length);
      for (let index = 0; index < beforeRows.length; index += 1) {
        const beforeRow = beforeRows[index];
        const afterRow = afterRows[index];
        if (['1', '2', '3'].includes(beforeRow.id)) {
          assert.equal(afterRow.line_user_id, null);
          assert.equal(afterRow.line_linked_at, null);
          assert.ok(afterRow.updated_at > beforeRow.updated_at);
          assert.deepEqual(afterRow, {
            ...beforeRow,
            line_user_id: null,
            line_linked_at: null,
            updated_at: afterRow.updated_at,
          });
        } else {
          assert.deepEqual(afterRow, beforeRow);
        }
      }
    });

    it('is idempotent and leaves already-cleaned and genuine bindings unchanged on rerun', async () => {
      await db.pool.query(
        `UPDATE tenants SET line_user_id = 'U-demo-021',
          line_linked_at = CURRENT_TIMESTAMP WHERE id = 21`,
      );
      await db.pool.query(
        'UPDATE tenants SET line_user_id = $1, line_linked_at = CURRENT_TIMESTAMP WHERE id = 22',
        [`U${'b'.repeat(32)}`],
      );
      assert.equal((await db.pool.query(migration)).rowCount, 1);
      const once = (await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows;
      assert.equal((await db.pool.query(migration)).rowCount, 0);
      assert.deepEqual((await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows, once);
    });

    it('links a cleaned room through the admin code endpoint and signed webhook, then allows resident data access', async () => {
      await db.pool.query(
        `UPDATE tenants SET line_user_id = 'U-demo-021',
          line_linked_at = CURRENT_TIMESTAMP WHERE id = 21`,
      );
      await db.pool.query(migration);
      const admin = await signIn();
      const created = await admin.request('/tenants/21/link-code', { method: 'POST', body: {} });
      assert.equal(created.status, 200);
      const code = created.json.data.code;
      assert.match(code, /^[A-F0-9]{6}$/);

      const lineUserId = `U${'c'.repeat(32)}`;
      const body = JSON.stringify({
        events: [
          {
            type: 'message',
            source: { type: 'user', userId: lineUserId },
            message: { type: 'text', text: ` ${code.toLowerCase()} ` },
          },
        ],
      });
      const signature = crypto
        .createHmac('sha256', process.env.LINE_CHANNEL_SECRET)
        .update(body)
        .digest('base64');
      const sendWebhook = () =>
        fetch(`${db.baseURL}/line/webhook`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-line-signature': signature },
          body,
          signal: AbortSignal.timeout(15000),
        });
      assert.equal((await sendWebhook()).status, 200);

      const linked = (
        await db.pool.query('SELECT line_user_id, line_linked_at FROM tenants WHERE id = 21')
      ).rows[0];
      assert.equal(linked.line_user_id, lineUserId);
      assert.ok(linked.line_linked_at);
      assert.ok(
        (await db.pool.query('SELECT used_at FROM link_codes WHERE code = $1', [code])).rows[0]
          .used_at,
      );
      const resident = await loadResidentData(lineUserId);
      assert.equal(resident.resident.room, '205');
      assert.equal(resident.resident.lineLinked, true);
      assert.match((await admin.request('/tenants?q=205')).text, /ผูก LINE แล้ว/);

      assert.equal((await db.pool.query(migration)).rowCount, 0);
      assert.equal((await sendWebhook()).status, 200);
      assert.deepEqual(
        (await db.pool.query('SELECT line_user_id, line_linked_at FROM tenants WHERE id = 21'))
          .rows[0],
        linked,
      );
      assert.equal(
        (
          await db.pool.query(
            "SELECT count(*)::int AS count FROM audit_log WHERE action = 'TENANT_LINE_LINK'",
          )
        ).rows[0].count,
        1,
      );
    });
  },
);
