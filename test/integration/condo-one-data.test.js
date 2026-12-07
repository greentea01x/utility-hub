import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createDatabaseFixture } from '../helpers/database.js';

describe(
  'Condo one room and rate data update',
  {
    skip:
      !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL to run database integration tests',
    concurrency: false,
    timeout: 120000,
  },
  () => {
    let db;
    let configureCondoOne;
    let saveReadings;
    let generateDrafts;
    let approveBills;
    let confirmPayment;

    before(async () => {
      db = await createDatabaseFixture();
      ({ configureCondoOne } = await import('../../db/condo-one-data.js'));
      ({ saveReadings } = await import('../../services/readings.js'));
      ({ generateDrafts, approveBills } = await import('../../services/billing.js'));
      ({ confirmPayment } = await import('../../services/payment.js'));
    });
    beforeEach(async () => {
      await db.reset();
    });
    after(async () => {
      if (db) await db.close();
    });

    async function configure(options) {
      const client = await db.pool.connect();
      try {
        return await configureCondoOne(client, options);
      } finally {
        client.release();
      }
    }

    async function snapshot(tables) {
      const result = {};
      for (const table of tables) {
        result[table] = (await db.pool.query(`SELECT * FROM ${table} ORDER BY id`)).rows;
      }
      return result;
    }

    const configurationTables = ['rooms', 'tenants', 'rates', 'audit_log'];
    const financialTables = ['meter_readings', 'bills', 'bill_items', 'payments', 'receipts'];

    it('updates 89 rooms and November rates while preserving room identity and paid history', async () => {
      await db.pool.query("UPDATE tenants SET full_name = 'สมชาย ใจดี' WHERE room_id = 22");
      const originalRooms = (await db.pool.query('SELECT * FROM rooms ORDER BY id')).rows;
      const originalTenants = (await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows;
      await saveReadings({
        roomId: 21,
        period: '2026-09',
        values: { water: 1260, electric: 5350 },
        userId: 1,
        technicianName: 'ช่างสมชาย ทดสอบ',
      });
      await generateDrafts('2026-09', 1);
      const oldBill = (
        await db.pool.query("SELECT * FROM bills WHERE room_id = 21 AND period = '2026-09'")
      ).rows[0];
      assert.equal(oldBill.total, '1790.00');
      await approveBills([oldBill.id], 1);
      await confirmPayment(oldBill.id, 1);
      const financialBefore = await snapshot(financialTables);
      let backedUp = false;

      const client = await db.pool.connect();
      try {
        await configureCondoOne(client, {
          beforeApply: async (backup) => {
            assert.ok(backup, 'An original-data snapshot must be available before mutations');
            assert.deepEqual(
              (await client.query('SELECT * FROM rooms ORDER BY id')).rows,
              originalRooms,
            );
            backedUp = true;
          },
        });
      } finally {
        client.release();
      }
      assert.equal(backedUp, true);

      const rooms = (await db.pool.query('SELECT * FROM rooms ORDER BY room_number')).rows;
      assert.equal(rooms.length, 89);
      assert.deepEqual(
        rooms.map((room) => room.room_number),
        Array.from({ length: 89 }, (_, index) => `26/${String(index + 1).padStart(2, '0')}`),
      );
      assert.deepEqual(
        (
          await db.pool.query(
            'SELECT area_sqm, count(*)::int AS rooms FROM rooms GROUP BY area_sqm ORDER BY area_sqm',
          )
        ).rows,
        [
          { area_sqm: '35.00', rooms: 50 },
          { area_sqm: '50.00', rooms: 25 },
          { area_sqm: '70.00', rooms: 14 },
        ],
      );
      for (const [index, room] of rooms.entries()) {
        assert.equal(room.area_sqm, index < 50 ? '35.00' : index < 75 ? '50.00' : '70.00');
      }
      for (const original of originalRooms) {
        const room = rooms.find((candidate) => candidate.id === original.id);
        assert.ok(room, 'Existing room IDs must remain available to linked records');
        for (const key of [
          'floor',
          'status',
          'water_baseline',
          'electric_baseline',
          'created_at',
        ]) {
          assert.deepEqual(room[key], original[key]);
        }
      }
      const room21 = rooms.find((room) => room.id === '21');
      assert.equal(room21.room_number, '26/21');
      assert.equal(room21.area_sqm, '35.00');
      assert.equal(room21.water_baseline, '1250.00');
      assert.equal(room21.electric_baseline, '5280.00');
      const originalIds = new Set(originalRooms.map((room) => room.id));
      const added = rooms.filter((room) => !originalIds.has(room.id));
      assert.equal(added.length, 9);
      for (const room of added) {
        assert.equal(room.floor, 5);
        assert.equal(room.status, 'Vacant');
        assert.equal(room.water_baseline, '0.00');
        assert.equal(room.electric_baseline, '0.00');
      }

      const tenants = (await db.pool.query('SELECT * FROM tenants ORDER BY id')).rows;
      assert.equal(tenants.length, originalTenants.length, 'No occupants may be fabricated');
      for (const tenant of tenants) {
        const original = originalTenants.find((candidate) => candidate.id === tenant.id);
        for (const key of ['room_id', 'phone', 'status', 'line_user_id', 'line_linked_at']) {
          assert.deepEqual(tenant[key], original[key]);
        }
      }
      assert.equal(tenants.find((tenant) => tenant.room_id === '22').full_name, 'สมชาย ใจดี');
      assert.equal(
        tenants.find((tenant) => tenant.room_id === '21').full_name,
        'ผู้พักอาศัยห้อง 26/21',
      );
      assert.deepEqual(
        (
          await db.pool.query(
            'SELECT utility_type, unit_price, effective_from FROM rates ORDER BY utility_type, effective_from',
          )
        ).rows,
        [
          { utility_type: 'common', unit_price: '35.00', effective_from: '2026-01-01' },
          { utility_type: 'common', unit_price: '60.00', effective_from: '2026-11-01' },
          { utility_type: 'electric', unit_price: '8.00', effective_from: '2026-01-01' },
          { utility_type: 'electric', unit_price: '7.00', effective_from: '2026-11-01' },
          { utility_type: 'water', unit_price: '18.00', effective_from: '2026-01-01' },
        ],
      );
      assert.deepEqual(await snapshot(financialTables), financialBefore);
      const auditActions = (
        await db.pool.query('SELECT DISTINCT action FROM audit_log ORDER BY action')
      ).rows.map((row) => row.action);
      for (const action of ['ROOM_CREATE', 'RATE_CHANGE']) assert.ok(auditActions.includes(action));
      assert.ok(auditActions.includes('ROOM_EDIT') || auditActions.includes('ROOM_AREA_CHANGE'));

      await saveReadings({
        roomId: 21,
        period: '2026-11',
        values: { water: 1270, electric: 5420 },
        userId: 1,
        technicianName: 'ช่างสมชาย ทดสอบ',
      });
      await generateDrafts('2026-11', 1);
      const novemberBill = (
        await db.pool.query("SELECT * FROM bills WHERE room_id = 21 AND period = '2026-11'")
      ).rows[0];
      assert.equal(novemberBill.total, '2770.00');
      assert.deepEqual(
        (
          await db.pool.query(
            'SELECT utility_type, quantity, unit_price, amount FROM bill_items WHERE bill_id = $1 ORDER BY utility_type',
            [novemberBill.id],
          )
        ).rows,
        [
          { utility_type: 'common', quantity: '35.00', unit_price: '60.00', amount: '2100.00' },
          { utility_type: 'electric', quantity: '70.00', unit_price: '7.00', amount: '490.00' },
          { utility_type: 'water', quantity: '10.00', unit_price: '18.00', amount: '180.00' },
        ],
      );
      assert.deepEqual(
        (await db.pool.query('SELECT * FROM bills WHERE id = $1', [oldBill.id])).rows,
        financialBefore.bills,
      );
    });

    it('can be repeated without duplicate rooms, rates, or audit entries', async () => {
      await configure();
      const beforeRepeat = await snapshot(configurationTables);
      await configure();
      assert.deepEqual(await snapshot(configurationTables), beforeRepeat);
    });

    it('rolls back renamed rooms, tenant labels, rates, and audit entries if adding a room fails', async () => {
      await db.pool.query(
        'ALTER TABLE rooms ADD CONSTRAINT test_existing_rooms_only CHECK (id <= 80)',
      );
      const beforeFailure = await snapshot([...configurationTables, ...financialTables]);
      await assert.rejects(configure(), { code: '23514' });
      assert.deepEqual(await snapshot([...configurationTables, ...financialTables]), beforeFailure);
    });
  },
);
