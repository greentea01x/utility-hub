import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import pool from '../db/pool.js';
import { AppError } from '../lib/errors.js';
import { operatorHome } from '../lib/permissions.js';

const credentials = z.object({ username: z.string().min(1), password: z.string().min(1) });
const router = Router();

router.use('/login', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.get(['/login', '/login/session'], (req, res, next) => {
  const refresh = req.path === '/login/session';
  if (req.session.user) {
    const home = operatorHome(req.session.user.role);
    return refresh ? res.json({ redirectTo: home }) : res.redirect(home);
  }
  return req.session.save((error) => {
    if (error) return next(new AppError(503, 'DB_UNAVAILABLE', 'ฐานข้อมูลไม่พร้อมใช้งาน'));
    if (refresh) return res.json({ csrfToken: res.locals.csrfToken });
    return res.render('pages/login', {
      title: 'เข้าสู่ระบบ',
      username: '',
      ...(req.query.expired ? { error: 'หน้าเข้าสู่ระบบหมดอายุ กรุณากรอกรหัสผ่านอีกครั้ง' } : {}),
    });
  });
});

router.post('/login', async (req, res, next) => {
  try {
    const input = credentials.parse(req.body);
    const [rows] = await pool.execute(
      "SELECT id, username, display_name, password_hash, role FROM users WHERE username = ? AND status = 'Active'",
      [input.username],
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) {
      return res.status(200).render('pages/login', {
        title: 'เข้าสู่ระบบ',
        username: input.username,
        error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง',
      });
    }
    const identity = {
      id: user.id,
      username: user.username,
      displayName: user.display_name,
      role: user.role,
    };
    return req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.user = identity;
      return req.session.save((saveError) =>
        saveError ? next(saveError) : res.redirect(operatorHome(identity.role)),
      );
    });
  } catch (error) {
    if (error instanceof z.ZodError)
      return res.status(422).render('pages/login', {
        title: 'เข้าสู่ระบบ',
        username: req.body.username ?? '',
        error: 'กรอกชื่อผู้ใช้และรหัสผ่าน',
      });
    return next(error);
  }
});

router.post('/logout', (req, res, next) =>
  req.session.destroy((error) => (error ? next(error) : res.redirect('/login'))),
);

export default router;
