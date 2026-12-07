import { Router } from 'express';
import pool from '../db/pool.js';
import { runDailyJob } from '../services/jobs.js';
import { drainNotifications } from '../services/line-notify.js';

const router = Router();
export async function healthz(_req, res) {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ data: { status: 'ok' } });
  } catch {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable' } });
  }
}
router.get('/healthz', healthz);
router.post('/jobs/daily', async (req, res) => {
  if (!process.env.JOB_TOKEN || req.get('x-job-token') !== process.env.JOB_TOKEN)
    return res.sendStatus(401);
  const queued = await runDailyJob();
  res.json({ data: { ...queued, line: await drainNotifications({ limit: 200 }) } });
});
export default router;
