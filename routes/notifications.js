import { Router } from 'express';
import { drainNotifications } from '../services/line-notify.js';

const router = Router();
router.post('/api/notifications/drain', async (_req, res, next) => {
  try {
    return res.json({ data: await drainNotifications() });
  } catch (error) {
    return next(error);
  }
});
export default router;
