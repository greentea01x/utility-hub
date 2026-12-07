// Text the Condo one LINE account sends to residents: automatic answers to
// chat keywords, link-code results, and bill/payment notifications.
const amount = (value) =>
  Number(value ?? 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const units = (value) =>
  Number(value ?? 0).toLocaleString('th-TH', { maximumFractionDigits: 2 });
export const thaiDate = (value) => {
  if (!value) return '—';
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T12:00:00Z` : value);
  return new Intl.DateTimeFormat('th-TH-u-ca-gregory', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Bangkok',
  }).format(parsed);
};

const officeLine = (office = {}) =>
  `ชำระเงินสดที่สำนักงานนิติบุคคล เวลา ${office.hours || '08:00–22:00 น.'}`;

// bill: { label, room, water, electricity, common, total, dueDate }
export function billMessage(bill, office) {
  const lines = [`🔔 ค่าใช้จ่ายประจำเดือน ${bill.label}`, `ห้อง ${bill.room}`, ''];
  if (bill.water?.amount != null)
    lines.push(`💧 ค่าน้ำ ${units(bill.water.units)} หน่วย × ${amount(bill.water.rate)} บาท = ${amount(bill.water.amount)} บาท`);
  if (bill.electricity?.amount != null)
    lines.push(`⚡ ค่าไฟ ${units(bill.electricity.units)} หน่วย × ${amount(bill.electricity.rate)} บาท = ${amount(bill.electricity.amount)} บาท`);
  if (bill.common?.amount != null)
    lines.push(`🏢 ค่าส่วนกลาง ${units(bill.common.area)} ตร.ม. × ${amount(bill.common.rate)} บาท = ${amount(bill.common.amount)} บาท`);
  lines.push('', `💰 ยอดรวม ${amount(bill.total)} บาท`);
  if (bill.status === 'paid') lines.push(`✅ ชำระแล้ว${bill.receiptId ? ` เลขที่ใบเสร็จ ${bill.receiptId}` : ''}`);
  else lines.push(`📅 กรุณาชำระภายในวันที่ ${thaiDate(bill.dueDate)}`, '', officeLine(office));
  return lines.join('\n');
}

export function paymentMessage({ room, amount: paid, paidDate, receiptNumber }) {
  return [
    '✅ ยืนยันการชำระเงิน',
    `ห้อง ${room}`,
    `ได้รับชำระค่าใช้จ่ายจำนวน ${amount(paid)} บาท เรียบร้อยแล้ว`,
    `วันที่ ${thaiDate(paidDate)}`,
    `เลขที่ใบเสร็จ ${receiptNumber}`,
    '',
    'ขอบคุณครับ/ค่ะ',
  ].join('\n');
}

// The common fee is billed once a year: room area × rate per square metre per year.
export function commonFeeMessage({ room, area, rate }, office) {
  const yearly = Number(area) * Number(rate);
  return [
    `🏢 ค่าส่วนกลางรายปี ห้อง ${room}`,
    '',
    `พื้นที่ ${units(area)} ตร.ม. × ${amount(rate)} บาท/ตร.ม./ปี`,
    `= ${amount(yearly)} บาท ต่อปี`,
    '',
    'เรียกเก็บปีละครั้ง แยกจากบิลค่าน้ำ–ค่าไฟรายเดือน',
    officeLine(office),
  ].join('\n');
}

export const helpMessage = [
  'พิมพ์คำเหล่านี้เพื่อดูข้อมูลห้องของคุณได้เลย',
  '',
  '💧 ค่าน้ำ  ⚡ ค่าไฟ  🧾 บิล',
  '🏢 ค่าส่วนกลาง',
  '📄 ใบเสร็จ',
].join('\n');

export const unlinkedMessage = [
  'บัญชี LINE นี้ยังไม่ได้ผูกกับห้องพัก',
  'ขอรหัสผูกบัญชี 6 หลักจากสำนักงานนิติบุคคล แล้วพิมพ์รหัสนั้นในแชตนี้',
].join('\n');

export const linkFailedMessage = [
  'รหัสนี้ใช้ไม่ได้ อาจพิมพ์ผิด หมดอายุ หรือถูกใช้ไปแล้ว',
  'กรุณาตรวจสอบรหัส หรือขอรหัสใหม่จากสำนักงานนิติบุคคล',
].join('\n');

export const linkedMessage = (room) =>
  [`✅ ผูกบัญชี LINE กับห้อง ${room} เรียบร้อยแล้ว`, '', helpMessage].join('\n');

const topics = [
  ['common', /ส่วนกลาง/],
  ['receipt', /ใบเสร็จ/],
  ['bill', /ค่าน้ำ|ค่าไฟ|น้ำไฟ|บิล|ยอด|ค้าง|ชำระ|จ่าย|ค่าใช้จ่าย/],
  ['help', /^(เมนู|ช่วยเหลือ|help|วิธีใช้)$/i],
];
export const topicOf = (text) => topics.find(([, pattern]) => pattern.test(String(text).trim()))?.[0] ?? null;

const billView = (bill, room) => ({ ...bill, room });

// data is the result of loadResidentData for the sender.
export function answer(topic, data) {
  const room = data.resident.room;
  const latest = data.bills.find((bill) => bill.status === 'pending') ?? data.bills[0];
  if (topic === 'bill') {
    if (!latest) return 'ยังไม่มีบิลที่ออกให้ห้องของคุณ เมื่อสำนักงานออกบิลแล้วจะแจ้งในแชตนี้';
    return billMessage(billView(latest, room), data.office);
  }
  if (topic === 'common') {
    if (!data.resident.area || !data.rates.common) return 'ยังไม่มีข้อมูลค่าส่วนกลางของห้องนี้ กรุณาติดต่อสำนักงานนิติบุคคล';
    return commonFeeMessage({ room, area: data.resident.area, rate: data.rates.common }, data.office);
  }
  if (topic === 'receipt') {
    const receipt = data.receipts[0];
    if (!receipt) return 'ยังไม่มีใบเสร็จของห้องนี้';
    return paymentMessage({ room, amount: receipt.amount, paidDate: receipt.date, receiptNumber: receipt.id });
  }
  return helpMessage;
}

const bangkokToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date());
export function reminderLine(type, dueDate, today = bangkokToday()) {
  if (type === 'PRE_DUE') return '⏰ แจ้งเตือน บิลของคุณใกล้ครบกำหนดชำระ';
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${dueDate}T00:00:00Z`)) / 86400000);
  return days > 0
    ? `❗ แจ้งเตือน บิลนี้เลยกำหนดชำระมาแล้ว ${days} วัน กรุณาชำระที่สำนักงานนิติบุคคล`
    : '❗ แจ้งเตือน มีบิลค้างชำระ กรุณาชำระที่สำนักงานนิติบุคคล';
}
