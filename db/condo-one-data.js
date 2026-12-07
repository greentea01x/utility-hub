import assert from 'node:assert/strict';

const reason = 'User-requested Condo one room layout and rates, 2026-11-17';
const protectedTables = ['meter_readings', 'bills', 'bill_items', 'payments', 'receipts'];

export function condoOnePlan(rooms) {
  const expected = Array.from(
    { length: 89 },
    (_, index) => `26/${String(index + 1).padStart(2, '0')}`,
  );
  const alreadyConfigured =
    rooms.length === 89 &&
    expected.every((number) => rooms.some((room) => room.room_number === number));
  const originalLayout =
    rooms.length === 80 && rooms.every((room) => /^\d{3}$/.test(room.room_number));
  if (!alreadyConfigured && !originalLayout) {
    throw new Error(
      'Expected the original 80-room layout or the complete 26/01–26/89 layout; refusing an ambiguous remapping.',
    );
  }
  const ordered = alreadyConfigured
    ? expected.map((number) => rooms.find((room) => room.room_number === number))
    : [...rooms].sort((a, b) => a.floor - b.floor || a.room_number.localeCompare(b.room_number));
  const lastFloor = Math.max(...rooms.map((room) => room.floor));
  return expected.map((roomNumber, index) => ({
    id: ordered[index]?.id ?? null,
    old_room_number: ordered[index]?.room_number ?? null,
    room_number: roomNumber,
    floor: ordered[index]?.floor ?? lastFloor,
    area_sqm: index < 50 ? 35 : index < 75 ? 50 : 70,
  }));
}

async function protectedSnapshot(client) {
  const result = {};
  for (const table of protectedTables) {
    const { rows } = await client.query(`SELECT count(*)::int AS count,
      md5(COALESCE(string_agg(row_to_json(t)::text, '' ORDER BY id), '')) AS checksum FROM ${table} t`);
    result[table] = rows[0];
  }
  return result;
}

export async function inspectCondoOne(client) {
  const { rows: rooms } = await client.query('SELECT * FROM rooms ORDER BY floor, room_number');
  const { rows: rates } = await client.query(
    'SELECT id,utility_type,unit_price,effective_from::text AS effective_from,created_by,created_at FROM rates ORDER BY utility_type,effective_from',
  );
  const { rows: tenants } = await client.query('SELECT * FROM tenants ORDER BY id');
  return {
    rooms,
    rates,
    tenants,
    protected: await protectedSnapshot(client),
    plan: condoOnePlan(rooms),
  };
}

export async function configureCondoOne(
  client,
  { effectiveFrom = '2026-11-01', actorId = '1', beforeApply } = {},
) {
  assert.match(
    effectiveFrom,
    /^\d{4}-\d{2}-01$/,
    'Rates must start on the first day of a billing month',
  );
  await client.query('BEGIN');
  try {
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query(
      'LOCK TABLE rooms, tenants, rates, meter_readings, bills, bill_items, payments, receipts IN SHARE ROW EXCLUSIVE MODE',
    );
    const { rows: actors } = await client.query(
      "SELECT id FROM users WHERE id=$1 AND role='admin' AND status='Active'",
      [actorId],
    );
    assert.equal(actors.length, 1, 'An active administrator is required for the audit trail');
    const before = await inspectCondoOne(client);
    const existingChanges = before.plan.filter((entry) => {
      const previous = before.rooms.find((room) => room.id === entry.id);
      return (
        previous &&
        (previous.room_number !== entry.room_number || Number(previous.area_sqm) !== entry.area_sqm)
      );
    });
    const newRooms = before.plan.filter((entry) => !entry.id);
    const rateChanges = [
      { utility_type: 'electric', unit_price: 7 },
      { utility_type: 'common', unit_price: 60 },
    ].filter((entry) => {
      const existing = before.rates.find(
        (rate) => rate.utility_type === entry.utility_type && rate.effective_from === effectiveFrom,
      );
      if (existing && Number(existing.unit_price) !== entry.unit_price)
        throw new Error(
          `Existing ${entry.utility_type} rate at ${effectiveFrom} differs; preserve history and review explicitly.`,
        );
      if (
        before.rates.some(
          (rate) => rate.utility_type === entry.utility_type && rate.effective_from > effectiveFrom,
        )
      )
        throw new Error(
          `A later ${entry.utility_type} rate exists; review effective dates before applying.`,
        );
      return !existing;
    });
    if (beforeApply)
      await beforeApply({
        ...before,
        effectiveFrom,
        actorId,
        capturedAt: new Date().toISOString(),
      });

    if (existingChanges.length) {
      await client.query(
        `UPDATE rooms r SET room_number=p.room_number, area_sqm=p.area_sqm, updated_at=CURRENT_TIMESTAMP
        FROM jsonb_to_recordset($1::jsonb) AS p(id bigint,room_number text,area_sqm numeric) WHERE r.id=p.id`,
        [JSON.stringify(existingChanges)],
      );
    }
    let created = [];
    if (newRooms.length) {
      ({ rows: created } = await client.query(
        `INSERT INTO rooms(room_number,floor,area_sqm,status,water_baseline,electric_baseline)
        SELECT room_number,floor,area_sqm,'Vacant',0,0 FROM jsonb_to_recordset($1::jsonb) AS p(room_number text,floor smallint,area_sqm numeric)
        ORDER BY room_number RETURNING *`,
        [JSON.stringify(newRooms)],
      ));
    }
    let renamedTenants = [];
    if (existingChanges.length) {
      ({ rows: renamedTenants } = await client.query(
        `UPDATE tenants t SET full_name='ผู้พักอาศัยห้อง '||p.room_number,updated_at=CURRENT_TIMESTAMP
        FROM jsonb_to_recordset($1::jsonb) AS p(id bigint,old_room_number text,room_number text)
        WHERE t.room_id=p.id AND t.full_name='ผู้พักอาศัยห้อง '||p.old_room_number AND p.old_room_number<>p.room_number
        RETURNING t.id,t.room_id,t.full_name`,
        [JSON.stringify(existingChanges)],
      ));
    }
    let newRates = [];
    if (rateChanges.length) {
      ({ rows: newRates } = await client.query(
        `INSERT INTO rates(utility_type,unit_price,effective_from,created_by)
        SELECT utility_type,unit_price,$2::date,$3 FROM jsonb_to_recordset($1::jsonb) AS p(utility_type text,unit_price numeric)
        RETURNING id,utility_type,unit_price,effective_from::text AS effective_from,created_by,created_at`,
        [JSON.stringify(rateChanges), effectiveFrom, actorId],
      ));
    }
    const after = await inspectCondoOne(client);
    assert.equal(after.rooms.length, 89);
    assert.equal(new Set(after.rooms.map((room) => room.room_number)).size, 89);
    for (const entry of after.plan) {
      const room = after.rooms.find((item) => item.id === entry.id);
      assert.equal(Number(room.area_sqm), entry.area_sqm);
    }
    assert.deepEqual(
      after.protected,
      before.protected,
      'Meter history, bills and payments must be unchanged',
    );
    assert.equal(after.tenants.length, before.tenants.length);
    for (const oldTenant of before.tenants) {
      const next = after.tenants.find((tenant) => tenant.id === oldTenant.id);
      const plan = before.plan.find((entry) => entry.id === oldTenant.room_id);
      const expectedName =
        plan && oldTenant.full_name === `ผู้พักอาศัยห้อง ${plan.old_room_number}`
          ? `ผู้พักอาศัยห้อง ${plan.room_number}`
          : oldTenant.full_name;
      assert.equal(next.full_name, expectedName);
      for (const key of Object.keys(oldTenant).filter(
        (key) => !['full_name', 'updated_at'].includes(key),
      ))
        assert.deepEqual(next[key], oldTenant[key]);
    }
    for (const oldRoom of before.rooms) {
      const next = after.rooms.find((room) => room.id === oldRoom.id);
      for (const key of ['floor', 'status', 'water_baseline', 'electric_baseline', 'created_at'])
        assert.deepEqual(next[key], oldRoom[key]);
    }
    const audit = existingChanges.map((entry) => ({
      entity_type: 'room',
      entity_id: entry.id,
      action: 'ROOM_EDIT',
      before_json: before.rooms.find((room) => room.id === entry.id),
      after_json: {
        ...after.rooms.find((room) => room.id === entry.id),
        renamed_placeholder_tenants: renamedTenants.filter((tenant) => tenant.room_id === entry.id),
      },
    }));
    audit.push(
      ...created.map((room) => ({
        entity_type: 'room',
        entity_id: room.id,
        action: 'ROOM_CREATE',
        before_json: null,
        after_json: room,
      })),
    );
    audit.push(
      ...newRates.map((rate) => ({
        entity_type: 'rate',
        entity_id: rate.id,
        action: 'RATE_CHANGE',
        before_json: null,
        after_json: rate,
      })),
    );
    if (audit.length)
      await client.query(
        `INSERT INTO audit_log(entity_type,entity_id,action,actor_user_id,actor_source,before_json,after_json,reason)
      SELECT entity_type,entity_id,action,$2,'user',before_json,after_json,$3
      FROM jsonb_to_recordset($1::jsonb) AS p(entity_type text,entity_id bigint,action text,before_json jsonb,after_json jsonb)`,
        [JSON.stringify(audit), actorId, reason],
      );
    const summary = {
      rooms: 89,
      range: '26/01–26/89',
      updatedRooms: existingChanges.length,
      createdRooms: created.length,
      renamedPlaceholderTenants: renamedTenants.length,
      newRates: newRates.length,
      auditEntries: audit.length,
      areaDistribution: [
        { area: 35, rooms: 50 },
        { area: 50, rooms: 25 },
        { area: 70, rooms: 14 },
      ],
      effectiveFrom,
      electric: 7,
      common: 60,
      addedRoomsFloor: newRooms[0]?.floor ?? null,
      protectedHistoryUnchanged: true,
    };
    await client.query('COMMIT');
    return summary;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
