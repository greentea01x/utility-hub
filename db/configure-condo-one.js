import { mkdir, writeFile } from 'node:fs/promises';
import pg from 'pg';
import { connectionString } from './connection.js';
import { configureCondoOne, inspectCondoOne } from './condo-one-data.js';

const client = new pg.Client({ connectionString, connectionTimeoutMillis: 10000 });
await client.connect();
try {
  if (process.argv.includes('--apply')) {
    let backupPath;
    const summary = await configureCondoOne(client, {
      beforeApply: async (snapshot) => {
        const directory = new URL('./backups/', import.meta.url);
        await mkdir(directory, { recursive: true, mode: 0o700 });
        const file = new URL(
          `condo-one-before-${new Date().toISOString().replaceAll(':', '-')}.json`,
          directory,
        );
        await writeFile(file, JSON.stringify(snapshot, null, 2), { mode: 0o600, flag: 'wx' });
        backupPath = file.pathname;
      },
    });
    console.log(JSON.stringify({ ...summary, backupPath }, null, 2));
  } else {
    await client.query('BEGIN READ ONLY');
    const snapshot = await inspectCondoOne(client);
    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          existingRooms: snapshot.rooms.length,
          targetRooms: snapshot.plan.length,
          plan: snapshot.plan,
          protectedHistory: snapshot.protected,
        },
        null,
        2,
      ),
    );
    await client.query('ROLLBACK');
  }
} finally {
  await client.end();
}
