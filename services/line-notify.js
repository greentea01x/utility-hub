import pool from '../db/pool.js';
import { log } from '../lib/log.js';
import { loadResidentData } from './resident.js';
import { billMessage, paymentMessage } from './line-bot.js';
import { lineMessagingEnabled, pushText } from './line-messaging.js';

const MAX_ATTEMPTS = 3;
const reminderLead = {
  PRE_DUE: '⏰ แจ้งเตือน บิลของคุณใกล้ครบกำหนดชำระ',
  OVERDUE: '❗ แจ้งเตือน มีบิลค้างชำระ กรุณาชำระที่สำนักงานนิติบุคคล',
};

// Builds the chat text for one notification from the bill owner's own data,
// so a resident only ever receives their own bill.
async function compose({ type, bill_id: billId, line_user_id: lineUserId }) {
  const data = await loadResidentData(lineUserId);
  const bill = data.bills.find((entry) => entry.id === String(billId));
  if (!bill) return null;
  const view = { ...bill, room: data.resident.room };
  if (type === 'PAID') {
    const receipt = data.receipts.find((entry) => entry.billId === String(billId));
    if (!receipt) return null;
    return paymentMessage({ room: view.room, amount: receipt.amount, paidDate: receipt.date, receiptNumber: receipt.id });
  }
  if (type === 'BILL') return billMessage(view, data.office);
  if (bill.status === 'paid') return null;
  return `${reminderLead[type]}\n\n${billMessage(view, data.office)}`;
}

async function deliver(row) {
  if (!row.line_user_id) {
    await pool.execute("UPDATE notifications SET status = 'skipped_no_line' WHERE id = ?", [row.id]);
    return 'skipped';
  }
  try {
    const text = await compose(row);
    if (!text) {
      // Paid or no longer visible to this resident: nothing to send.
      await pool.execute("UPDATE notifications SET status = 'skipped_no_line', attempt_count = attempt_count + 1 WHERE id = ?", [row.id]);
      return 'skipped';
    }
    await pushText(row.line_user_id, text, `condo-one-notification-${row.id}`);
    await pool.execute(
      "UPDATE notifications SET status = 'sent', body = ?, sent_at = CURRENT_TIMESTAMP, attempt_count = attempt_count + 1 WHERE id = ?",
      [text.slice(0, 400), row.id],
    );
    return 'sent';
  } catch (error) {
    log('warn', 'LINE notification failed', { notification: row.id, status: error.status ?? error.code ?? 'UNKNOWN' });
    await pool.execute("UPDATE notifications SET status = 'failed', attempt_count = attempt_count + 1 WHERE id = ?", [row.id]);
    return 'failed';
  }
}

const pendingSql = `SELECT n.id, n.type, n.bill_id, t.line_user_id
  FROM notifications n JOIN tenants t ON t.id = n.tenant_id
  WHERE n.status IN ('queued', 'failed') AND n.attempt_count < ${MAX_ATTEMPTS}
    AND n.bill_id IS NOT NULL AND n.type IN ('BILL', 'PAID', 'PRE_DUE', 'OVERDUE')`;

export async function drainNotifications({ ids, limit = 20 } = {}) {
  const result = { sent: 0, failed: 0, skipped: 0 };
  if (!lineMessagingEnabled()) return { ...result, disabled: true };
  const { rows } = ids
    ? await pool.query(`${pendingSql} AND n.id = ANY($1::bigint[]) ORDER BY n.id`, [ids])
    : await pool.query(`${pendingSql} ORDER BY n.id LIMIT $1`, [limit]);
  for (const row of rows) result[await deliver(row)] += 1;
  const [[{ remaining }]] = await pool.execute(
    `SELECT COUNT(*)::int AS remaining FROM notifications
     WHERE status IN ('queued', 'failed') AND attempt_count < ${MAX_ATTEMPTS}`,
  );
  return { ...result, remaining };
}

// Queues one message per bill for its recorded owner, then sends right away.
async function queueAndSend(type, billIds) {
  if (!billIds.length) return { sent: 0, failed: 0, skipped: 0 };
  const [rows] = await pool.execute(
    `INSERT INTO notifications (bill_id, tenant_id, type, body)
     SELECT b.id, b.tenant_id, ?, ?
     FROM bills b JOIN tenants t ON t.id = b.tenant_id AND t.status = 'Active'
     WHERE b.id = ANY(?::bigint[]) RETURNING id`,
    [type, type === 'BILL' ? 'แจ้งบิลค่าใช้จ่ายประจำเดือน' : 'ยืนยันการชำระเงิน', billIds],
  );
  if (!rows.length) return { sent: 0, failed: 0, skipped: 0 };
  return drainNotifications({ ids: rows.map((row) => row.id) });
}

// Callers run these after their transaction commits; a LINE problem must never
// undo an approval or a payment, so errors are logged and swallowed.
const safely = (label, work) =>
  work().catch((error) => {
    log('warn', label, { code: typeof error?.code === 'string' ? error.code : 'UNKNOWN' });
    return { sent: 0, failed: 0, skipped: 0, error: true };
  });

export const notifyBillsApproved = (billIds) =>
  safely('Bill notification failed', () => queueAndSend('BILL', billIds));
export const notifyPaymentConfirmed = (billId) =>
  safely('Payment notification failed', () => queueAndSend('PAID', [billId]));
