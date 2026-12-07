import assert from 'node:assert/strict';
import test from 'node:test';
import { answer, billMessage, commonFeeMessage, paymentMessage, topicOf } from '../../services/line-bot.js';
import { retryKeyFor } from '../../services/line-messaging.js';

const office = { hours: '08:00–22:00 น.' };

test('chat keywords map to topics', () => {
  assert.equal(topicOf('ค่าน้ำเดือนนี้เท่าไหร่'), 'bill');
  assert.equal(topicOf('ค่าไฟ'), 'bill');
  assert.equal(topicOf('ค่าส่วนกลาง'), 'common');
  assert.equal(topicOf('ขอใบเสร็จ'), 'receipt');
  assert.equal(topicOf('เมนู'), 'help');
  assert.equal(topicOf('สวัสดีครับ'), null);
});

test('monthly bill message lists water and electricity with the total and due date', () => {
  const text = billMessage({
    label: 'กันยายน 2026', room: '26/01', status: 'pending', total: 740, dueDate: '2026-09-05',
    water: { units: 10, rate: 18, amount: 180 }, electricity: { units: 80, rate: 7, amount: 560 }, common: { amount: null },
  }, office);
  assert.match(text, /ค่าใช้จ่ายประจำเดือน กันยายน 2026\nห้อง 26\/01/);
  assert.match(text, /ค่าน้ำ 10 หน่วย × 18 บาท = 180 บาท/);
  assert.match(text, /ค่าไฟ 80 หน่วย × 7 บาท = 560 บาท/);
  assert.doesNotMatch(text, /ส่วนกลาง/);
  assert.match(text, /ยอดรวม 740 บาท/);
  assert.match(text, /กรุณาชำระภายในวันที่ 5 กันยายน 2026/);
});

test('common fee is quoted per year from area × rate', () => {
  const text = commonFeeMessage({ room: '26/01', area: 35, rate: 60 }, office);
  assert.match(text, /35 ตร.ม. × 60 บาท\/ตร.ม.\/ปี/);
  assert.match(text, /= 2,100 บาท ต่อปี/);
});

test('payment confirmation carries the receipt number', () => {
  const text = paymentMessage({ room: '205', amount: 1790, paidDate: '2026-09-03', receiptNumber: 'REC-202609-000852' });
  assert.match(text, /ได้รับชำระค่าใช้จ่ายจำนวน 1,790 บาท/);
  assert.match(text, /วันที่ 3 กันยายน 2026/);
  assert.match(text, /เลขที่ใบเสร็จ REC-202609-000852/);
});

test('answers fall back politely when there is no bill or receipt yet', () => {
  const data = { resident: { room: '26/01', area: 35 }, rates: { common: 60 }, bills: [], receipts: [], office };
  assert.match(answer('bill', data), /ยังไม่มีบิล/);
  assert.match(answer('receipt', data), /ยังไม่มีใบเสร็จ/);
  assert.match(answer('common', data), /2,100 บาท ต่อปี/);
});

test('push retry keys are stable UUIDs', () => {
  const key = retryKeyFor('notification-1');
  assert.match(key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(key, retryKeyFor('notification-1'));
  assert.notEqual(key, retryKeyFor('notification-2'));
});

test('overdue reminders say how many days the bill is late', async () => {
  const { reminderLine } = await import('../../services/line-bot.js');
  assert.match(reminderLine('OVERDUE', '2026-12-05', '2026-12-13'), /เลยกำหนดชำระมาแล้ว 8 วัน/);
  assert.match(reminderLine('PRE_DUE', '2026-12-15', '2026-12-13'), /ใกล้ครบกำหนดชำระ/);
});
