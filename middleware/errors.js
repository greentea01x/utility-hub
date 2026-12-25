import { log } from '../lib/log.js';
import { operatorHome } from '../lib/permissions.js';

export function notFound(req, _res, next) {
  const error = new Error('ไม่พบหน้าที่ต้องการ');
  error.status = 404;
  next(error);
}

export function errors(error, req, res, next) {
  const status = error.status ?? 500;
  log('error', error.message, { status, path: req.path });
  if (res.headersSent) return next(error);
  if (req.path.startsWith('/api/')) {
    return res.status(status).json({
      error: {
        code: error.code ?? 'INTERNAL_ERROR',
        message: error.message,
        fields: error.fields,
      },
    });
  }
  if (status === 401) return res.redirect('/login');
  // A restored tab may carry an old token. Discard the POST and use a fresh page.
  if (error.code === 'CSRF_INVALID' && req.method === 'POST' && /^\/login\/?$/i.test(req.path)) {
    res.set('Cache-Control', 'no-store');
    const user = req.session?.user;
    return res.redirect(303, user ? operatorHome(user.role) : '/login?expired=1');
  }
  return res
    .status(status)
    .render(`pages/errors/${status === 403 ? '403' : status === 404 ? '404' : '500'}`, {
      title: 'เกิดข้อผิดพลาด',
      unavailable: status === 503 && error.code === 'DB_UNAVAILABLE',
    });
}
