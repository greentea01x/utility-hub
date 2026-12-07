import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import { createDatabaseFixture } from '../helpers/database.js';

describe('LINE resident data ownership', { skip: !process.env.TEST_DATABASE_URL && 'Set TEST_DATABASE_URL', concurrency: false, timeout: 240000 }, () => {
  let db, load;
  const lineUserId = `U${'c'.repeat(32)}`;
  before(async () => {
    db = await createDatabaseFixture();
    ({ loadResidentData: load } = await import('../../services/resident.js'));
    Object.assign(process.env, { LIFF_ID: '1234567890-demo', LINE_LOGIN_CHANNEL_ID: '1234567890', PUBLIC_BASE_URL: 'https://example.com' });
  });
  after(async () => { if (db) await db.close(); });
  beforeEach(async () => {
    await db.reset();
    await db.pool.query("UPDATE tenants SET line_user_id=$1, line_linked_at=CURRENT_TIMESTAMP WHERE id=21", [lineUserId]);
  });

  async function bill({ room = 21, owner = 21, period = '2031-06', status = 'Unpaid', approved = true } = {}) {
    const { rows: [row] } = await db.pool.query(`INSERT INTO bills (room_id,tenant_id,period,status,due_date,total,approved_at,approved_by)
      VALUES ($1,$2,$3::text,$4,($3::text || '-05')::date,2770,CASE WHEN $5 THEN CURRENT_TIMESTAMP END,1) RETURNING id`, [room, owner, period, status, approved]);
    await db.pool.query(`INSERT INTO bill_items (bill_id,utility_type,description,quantity,unit_price,amount) VALUES
      ($1,'water','Water',10,18,180),($1,'electric','Electric',70,7,490),($1,'common','Common',35,60,2100)`, [row.id]);
    return row.id;
  }
  async function receipt(id, label) {
    const { rows: [payment] } = await db.pool.query("INSERT INTO payments(bill_id,amount,received_by) VALUES($1,2770,1) RETURNING id", [id]);
    await db.pool.query('INSERT INTO receipts(payment_id,receipt_number) VALUES($1,$2)', [payment.id, label]);
    return payment.id;
  }

  it('returns only owned approved bills/receipts and public announcements', async () => {
    const owned = await bill({ status: 'Paid' });
    await receipt(owned, 'REC-OWNED');
    const otherRoom = await bill({ room: 22, owner: 22, status: 'Paid' });
    await receipt(otherRoom, 'REC-OTHER-ROOM');
    const previousOccupant = await bill({ owner: 22, period: '2031-05', status: 'Paid' });
    await receipt(previousOccupant, 'REC-PREVIOUS-OCCUPANT');
    await bill({ owner: null, period: '2031-04' });
    await bill({ period: '2031-03', status: 'Draft' });
    await bill({ period: '2031-02', status: 'Voided' });
    await bill({ period: '2031-01', approved: false });
    await db.pool.query(`INSERT INTO announcements(title,body,audience,created_by) VALUES
      ('PUBLIC-LINE','public message','all',1),('FLOOR-LINE','private message','floors',1)`);
    const result = await load(lineUserId);
    assert.deepEqual(result.bills.map(row => row.id), [String(owned)]);
    assert.deepEqual(result.receipts.map(row => row.id), ['REC-OWNED']);
    assert.equal(result.bills[0].total, 2770);
    assert.equal(result.bills[0].water.rate, 18);
    assert.equal(result.bills[0].electricity.amount, 490);
    assert.equal(result.bills[0].common.amount, 2100);
    assert.equal(result.bills[0].water.previous, null);
    assert.ok(result.announcements.some(row => row.title === 'PUBLIC-LINE'));
    assert.ok(result.announcements.every(row => row.title !== 'FLOOR-LINE'));
    assert.equal(JSON.stringify(result).includes(lineUserId), false);
  });

  it('revokes access for inactive, moved out, unlinked residents and inactive rooms', async () => {
    await assert.rejects(load(`U${'d'.repeat(32)}`), { code: 'NOT_LINKED' });
    await db.pool.query("UPDATE tenants SET status='Inactive' WHERE id=21");
    await assert.rejects(load(lineUserId), { code: 'NOT_LINKED' });
    await db.pool.query("UPDATE tenants SET status='Active',move_out_date=CURRENT_DATE WHERE id=21");
    await assert.rejects(load(lineUserId), { code: 'NOT_LINKED' });
    await db.pool.query('UPDATE tenants SET move_out_date=NULL WHERE id=21');
    await db.pool.query("UPDATE rooms SET status='Inactive' WHERE id=21");
    await assert.rejects(load(lineUserId), { code: 'NOT_LINKED' });
  });

  it('never exposes a voided payment as a receipt', async () => {
    const id = await bill({ status: 'Paid' });
    const paymentId = await receipt(id, 'REC-VOIDED');
    await db.pool.query("UPDATE payments SET voided_at=CURRENT_TIMESTAMP,void_reason='Test' WHERE id=$1", [paymentId]);
    const result = await load(lineUserId);
    assert.equal(result.receipts.length, 0);
    assert.equal(result.bills[0].receiptId, null);
  });

  it('scopes real HTTP requests to server session and cannot open staff pages', async () => {
    await bill();
    await bill({ room: 22, owner: 22 });
    const sid = randomUUID();
    await db.pool.query('INSERT INTO sessions(sid,sess,expire) VALUES($1,$2,CURRENT_TIMESTAMP + INTERVAL \'1 hour\')', [sid,
      JSON.stringify({ cookie: { originalMaxAge: 3600000, expires: new Date(Date.now()+3600000).toISOString(), httpOnly: true, path: '/' }, resident: { lineUserId, expiresAt: Date.now()+3600000 }, csrfToken: 'test-csrf' })]);
    const signature = createHmac('sha256', process.env.SESSION_SECRET).update(sid).digest('base64').replace(/=+$/, '');
    const cookie = `connect.sid=${encodeURIComponent(`s:${sid}.${signature}`)}`;
    const response = await fetch(db.baseURL+'/api/resident/data?roomId=22&tenantId=22', { headers: { cookie }, redirect: 'manual' });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.bills.length, 1);
    const staff = await fetch(db.baseURL+'/tenants', { headers: { cookie }, redirect: 'manual' });
    assert.equal(staff.status, 302);
    assert.equal(staff.headers.get('location'), '/login');
    const anonymous = await fetch(db.baseURL+'/api/resident/data', { redirect: 'manual' });
    assert.equal(anonymous.status, 401);
    const portal = await fetch(db.baseURL+'/resident/');
    assert.equal(portal.status, 200);
    assert.match(portal.headers.get('content-security-policy'), /script-src 'self' https:\/\/static.line-scdn.net;/);
    assert.doesNotMatch(staff.headers.get('content-security-policy'), /static.line-scdn.net/);
  });
});
