// Condo one — design mockup of the six pages behind the LINE rich menu.
// Sample data only; nothing here talks to the server or the database.
(function () {
  'use strict';

  const OFFICE = {
    name: 'สำนักงานนิติบุคคล Condo one',
    phone: '081-234-5678',
    location: 'สำนักงานนิติบุคคล',
    days: 'จันทร์ – อาทิตย์',
    openHour: 8,
    closeHour: 22,
    // After-hours emergency line (22:00–08:00).
    emergencyPhone: '080-880-8800',
    payment: 'เงินสดที่สำนักงานนิติบุคคล',
  };
  const RATES = { water: 18, electricity: 7, common: 60 }; // common: baht per sq.m. per year, billed in December
  const ROOM = {
    number: '26/01', floor: 1, area: 35, status: 'มีผู้เช่า', resident: 'คุณลูกบ้าน ตัวอย่าง',
    phone: '08x-xxx-5678', moveIn: '2025-07-01', lineLinkedAt: '2026-11-18',
  };
  const SERVICES = ['🏋️ ฟิตเนส', '🏊 สระว่ายน้ำ', '🗑️ เก็บขยะ', '🧹 แม่บ้าน', '🛡️ รปภ. 24 ชม.'];

  const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = (n, d = 0) => Number(n).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d });
  const thDate = (iso, short = true) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${(short ? SHORT : MONTHS)[m - 1]} ${y}`; };

  // ---- sample bills: July 2025 → November 2026 ----
  const water = [8, 9, 10, 9, 10, 11, 9, 8, 10, 11, 10, 9, 10, 11, 10, 9, 10];
  const elec = [72, 78, 65, 60, 58, 62, 60, 64, 70, 75, 80, 76, 68, 65, 60, 65, 70];
  const payDay = [3, 4, 2, 5, 3, 6, 4, 3, 2, 5, 4, 3, 4, 2, 4, 3];
  let wMeter = 1100, eMeter = 7300;
  const bills = water.map((wu, i) => {
    const year = 2025 + Math.floor((6 + i) / 12), month = ((6 + i) % 12) + 1;
    const next = month === 12 ? [year + 1, 1] : [year, month + 1];
    const pad = (n) => String(n).padStart(2, '0');
    const period = `${year}${pad(month)}`;
    const w = { from: wMeter, to: (wMeter += wu), units: wu, rate: RATES.water, amount: wu * RATES.water };
    const e = { from: eMeter, to: (eMeter += elec[i]), units: elec[i], rate: RATES.electricity, amount: elec[i] * RATES.electricity };
    const common = month === 12 ? { area: ROOM.area, rate: RATES.common, amount: ROOM.area * RATES.common } : null;
    const paid = i < water.length - 1;
    return {
      period, year, month, label: `${MONTHS[month - 1]} ${year}`, short: `${SHORT[month - 1]} ${String(year).slice(2)}`,
      water: w, electricity: e, common,
      total: w.amount + e.amount + (common ? common.amount : 0),
      issued: `${next[0]}-${pad(next[1])}-01`, due: `${next[0]}-${pad(next[1])}-10`,
      paidOn: paid ? `${next[0]}-${pad(next[1])}-${pad(payDay[i])}` : null,
      receipt: paid ? `REC-${period}-001` : null,
      invoice: `INV-${period}-2601`,
    };
  }).reverse(); // newest first
  const billBy = (p) => bills.find((b) => b.period === p);

  const NEWS = [
    { id: 1, pinned: true, cat: 'maintenance', catLabel: 'ซ่อมบำรุง', emoji: '🚰', color: 'c-sky', date: '2026-12-07',
      title: 'งดจ่ายน้ำชั่วคราว วันพฤหัสบดีที่ 10 ธันวาคม 09:00–12:00 น.',
      body: ['นิติบุคคลจะล้างทำความสะอาดถังเก็บน้ำประจำปี ในวันพฤหัสบดีที่ 10 ธันวาคม 2026 เวลา 09:00–12:00 น. ระหว่างนี้จะไม่มีน้ำใช้ทุกห้อง', 'กรุณาสำรองน้ำไว้ใช้ล่วงหน้า หลังเปิดน้ำแล้ว น้ำอาจมีสีขุ่นเล็กน้อยในช่วงแรก ให้เปิดทิ้งไว้ประมาณ 1–2 นาที', 'ขออภัยในความไม่สะดวก หากมีข้อสงสัยติดต่อสำนักงานนิติบุคคลได้ทุกวัน 08:00–22:00 น.'] },
    { id: 2, cat: 'finance', catLabel: 'การเงิน', emoji: '💰', color: 'c-mint', date: '2026-12-01', unread: true,
      title: 'บิลเดือนพฤศจิกายนออกแล้ว และแจ้งค่าส่วนกลางรายปี',
      body: ['บิลค่าน้ำและค่าไฟเดือนพฤศจิกายน 2026 ส่งเข้า LINE ของทุกห้องแล้ว กรุณาชำระภายในวันที่ 10 ธันวาคม 2026', 'ค่าส่วนกลางเรียกเก็บปีละครั้ง โดยจะรวมอยู่ในบิลเดือนธันวาคม (ออกบิลวันที่ 1 มกราคม 2027) คิดตามพื้นที่ห้อง × 60 บาท/ตร.ม. เดือนอื่นจะมีเฉพาะค่าน้ำและค่าไฟ', 'ชำระด้วยเงินสดได้ที่สำนักงานนิติบุคคล ใบเสร็จจะส่งเข้า LINE ทันทีหลังชำระ'] },
    { id: 3, cat: 'event', catLabel: 'กิจกรรม', emoji: '🎉', color: 'c-peach', date: '2026-11-28',
      title: 'เชิญร่วมงานเลี้ยงปีใหม่ลูกบ้าน 28 ธันวาคม',
      body: ['ขอเชิญลูกบ้านทุกท่านร่วมงานเลี้ยงปีใหม่ วันจันทร์ที่ 28 ธันวาคม 2026 เวลา 18:00 น. ที่ล็อบบี้ชั้น 1', 'มีอาหาร เครื่องดื่ม และจับรางวัลสำหรับลูกบ้าน ลงชื่อร่วมงานได้ที่สำนักงานนิติบุคคลภายในวันที่ 20 ธันวาคม'] },
    { id: 4, cat: 'maintenance', catLabel: 'ซ่อมบำรุง', emoji: '🏊', color: 'c-sky', date: '2026-11-20',
      title: 'สระว่ายน้ำปิดปรับปรุง 24–25 พฤศจิกายน',
      body: ['สระว่ายน้ำปิดเพื่อเปลี่ยนระบบกรองน้ำ วันที่ 24–25 พฤศจิกายน 2026 และเปิดให้บริการตามปกติวันที่ 26 พฤศจิกายน'] },
    { id: 5, cat: 'security', catLabel: 'ความปลอดภัย', emoji: '🛡️', color: 'c-lilac', date: '2026-11-12',
      title: 'เปลี่ยนบัตรผ่านเข้าอาคารแบบใหม่',
      body: ['นิติบุคคลเปลี่ยนระบบบัตรผ่านเข้าอาคารเป็นแบบใหม่ ลูกบ้านรับบัตรใหม่ได้ที่สำนักงานภายในวันที่ 30 พฤศจิกายน 2026 โดยนำบัตรเดิมมาแลก', 'บัตรเดิมจะใช้ไม่ได้ตั้งแต่วันที่ 1 ธันวาคม 2026'] },
  ];

  const MENU = [
    { id: 'bills', emoji: '💰', label: 'ดูบิลเดือนนี้', sub: 'ยอดและวันครบกำหนด', color: 'c-mint' },
    { id: 'history', emoji: '🗓️', label: 'ประวัติชำระเงิน', sub: 'รายการย้อนหลัง', color: 'c-sky', check: true },
    { id: 'receipts', emoji: '🧾', label: 'ใบเสร็จรับเงิน', sub: 'หลักฐานการชำระ', color: 'c-cream' },
    { id: 'room', emoji: '🏢', label: 'ข้อมูลห้องพัก', sub: 'ห้องและบัญชีของคุณ', color: 'c-lilac' },
    { id: 'news', emoji: '📣', label: 'ข่าวสารคอนโด', sub: 'ประกาศสำหรับลูกบ้าน', color: 'c-peach' },
    { id: 'contact', emoji: '🎧', label: 'ติดต่อนิติบุคคล', sub: 'ช่องทางติดต่อสำนักงาน', color: 'c-sage' },
  ];
  const menu = (id) => MENU.find((m) => m.id === id);
  const emoji = (m) => `<span class="rm-emoji" aria-hidden="true">${m.emoji}${m.check ? '<i class="rm-check">✓</i>' : ''}</span>`;

  let historyFilter = 'all';

  // ---- shared pieces ----
  const topbar = (title, backTo = '#/') => `<header class="topbar no-print"><a class="back" href="${backTo}" aria-label="ย้อนกลับ">‹</a><h1>${esc(title)}</h1><span class="pill">ห้อง ${esc(ROOM.number)}</span></header>`;
  const hero = (id, title, text) => { const m = menu(id); return `<section class="page-hero ${m.color}">${emoji(m)}<div><h2>${esc(title)}</h2><p>${esc(text)}</p></div></section>`; };
  const status = (b) => b.paidOn ? '<span class="badge paid">✓ ชำระแล้ว</span>' : '<span class="badge unpaid">● รอชำระ</span>';
  const billLines = (b) => `<div class="lines">
      <div class="line"><span class="ico c-sky">💧</span><span class="n">ค่าน้ำ<small>${money(b.water.units)} หน่วย × ${money(b.water.rate)} บาท</small></span><b>${money(b.water.amount)}</b></div>
      <div class="line"><span class="ico c-cream">⚡</span><span class="n">ค่าไฟฟ้า<small>${money(b.electricity.units)} หน่วย × ${money(b.electricity.rate)} บาท</small></span><b>${money(b.electricity.amount)}</b></div>
      ${b.common ? `<div class="line"><span class="ico c-lilac">🏢</span><span class="n">ค่าส่วนกลางรายปี<small>${money(b.common.area)} ตร.ม. × ${money(b.common.rate)} บาท</small></span><b>${money(b.common.amount)}</b></div>` : ''}
    </div>`;

  // ---- home: the rich menu ----
  function home() {
    return `<section class="rm-banner"><div><p>Condo one</p><h1>บริการลูกบ้าน</h1><span>เลือกเมนูที่ต้องการได้เลย</span></div><img src="/images/resident-menu-buildings.svg" alt="" width="220" height="130"></section>
      <nav class="rm-grid" aria-label="เมนูบริการลูกบ้าน">${MENU.map((m) => `<a class="rm-card ${m.color}" href="#/${m.id}">${emoji(m)}<strong>${m.label}</strong><small>${m.sub}</small></a>`).join('')}</nav>
      <p class="home-note">แบบหน้าจอ · ข้อมูลตัวอย่างห้อง ${esc(ROOM.number)} · แตะเมนูเพื่อดูแต่ละหน้า</p>`;
  }

  // ---- 1. bill ----
  function billPage(period) {
    const b = period ? billBy(period) : bills[0];
    if (!b) return notFound('ไม่พบบิลนี้');
    const isLatest = b === bills[0];
    return `${topbar(isLatest ? 'บิลเดือนนี้' : 'รายละเอียดบิล', isLatest ? '#/' : '#/history')}
      ${hero('bills', `บิลเดือน${b.label}`, `ออกบิล ${thDate(b.issued)} · เลขที่ ${b.invoice}`)}
      <div class="wrap">
        <section class="card">
          <div class="row"><span class="eyebrow">${b.paidOn ? 'ยอดที่ชำระแล้ว' : 'ยอดที่ต้องชำระ'}</span>${status(b)}</div>
          <p class="amount">${money(b.total)} <small>บาท</small></p>
          <p class="muted small">${b.paidOn ? `ชำระเมื่อ ${thDate(b.paidOn)}` : `กรุณาชำระภายใน <b class="warn">${thDate(b.due)}</b>`}</p>
          ${billLines(b)}
          <div class="total"><span>รวมทั้งสิ้น</span><b>${money(b.total)} บาท</b></div>
          ${b.common ? '<p class="note">🏢 บิลเดือนธันวาคมรวมค่าส่วนกลางรายปีแล้ว ครอบคลุมบริการส่วนกลางทั้งปี</p>' : '<p class="note">🏢 ค่าส่วนกลางเก็บปีละครั้งในบิลเดือนธันวาคม เดือนนี้มีเฉพาะค่าน้ำและค่าไฟ</p>'}
        </section>
        <section class="card"><h3>เลขมิเตอร์</h3>
          <dl class="kv"><dt>💧 น้ำ</dt><dd>${money(b.water.from)} → ${money(b.water.to)}</dd><dt>⚡ ไฟฟ้า</dt><dd>${money(b.electricity.from)} → ${money(b.electricity.to)}</dd><dt>จดมิเตอร์</dt><dd>${thDate(b.issued)}</dd></dl>
        </section>
        ${b.paidOn
          ? `<a class="btn primary" href="#/receipts/${b.period}">🧾 ดูใบเสร็จรับเงิน</a>`
          : `<p class="note warm">💵 <b>วิธีชำระ</b> ชำระ${esc(OFFICE.payment)} ทุกวัน 08:00–22:00 น. แจ้งเลขห้อง ${esc(ROOM.number)} ใบเสร็จจะส่งเข้า LINE หลังชำระ</p><a class="btn soft" href="#/contact">สอบถามเรื่องบิลนี้</a>`}
        <a class="btn ghost" href="#/history">ดูประวัติชำระเงินทั้งหมด</a>
      </div>`;
  }

  // ---- 2. history ----
  function historyPage() {
    const paid = bills.filter((b) => b.paidOn), pending = bills.filter((b) => !b.paidOn);
    const shown = bills.filter((b) => historyFilter === 'all' || (historyFilter === 'paid' ? b.paidOn : !b.paidOn));
    const years = [...new Set(shown.map((b) => b.year))];
    return `${topbar('ประวัติชำระเงิน')}
      ${hero('history', 'ประวัติชำระเงินทั้งหมด', `ตั้งแต่เข้าพัก ${thDate(ROOM.moveIn)} · ${bills.length} รอบบิล`)}
      <div class="wrap"><div class="stats">
        <div class="c-mint"><span>ชำระแล้วทั้งหมด</span><b>${money(paid.reduce((s, b) => s + b.total, 0))} ฿</b><span>${paid.length} รายการ</span></div>
        <div class="c-peach"><span>รอชำระ</span><b>${money(pending.reduce((s, b) => s + b.total, 0))} ฿</b><span>${pending.length} รายการ</span></div>
      </div></div>
      <div class="chips" role="group" aria-label="กรองสถานะ">${[['all', 'ทั้งหมด'], ['pending', 'รอชำระ'], ['paid', 'ชำระแล้ว']].map(([v, t]) => `<button type="button" class="chip${historyFilter === v ? ' on' : ''}" data-filter="${v}" aria-pressed="${historyFilter === v}">${t}</button>`).join('')}</div>
      <div class="wrap">${years.map((y) => {
        const items = shown.filter((b) => b.year === y);
        return `<div class="year"><h3>ปี ${y}</h3><span class="muted small">รวม ${money(items.reduce((s, b) => s + b.total, 0))} บาท</span></div>
          ${items.map((b) => `<a class="list-item" href="#/bills/${b.period}"><span class="dot ${b.paidOn ? 'ok' : 'wait'}"></span><span class="grow"><b>${b.label}</b><span class="sub">${b.paidOn ? `ชำระ ${thDate(b.paidOn)} · ${b.receipt}` : `ครบกำหนด ${thDate(b.due)}`}</span>${b.common ? '<span class="tag-common">รวมค่าส่วนกลางรายปี</span>' : ''}</span><span class="end"><b>${money(b.total)} ฿</b>${status(b)}</span><span class="chev">›</span></a>`).join('')}`;
      }).join('') || '<p class="muted">ไม่มีรายการ</p>'}</div>`;
  }

  // ---- 3. receipts ----
  function receiptsPage() {
    const paid = bills.filter((b) => b.paidOn);
    const latest = paid[0];
    return `${topbar('ใบเสร็จรับเงิน')}
      ${hero('receipts', 'ใบเสร็จรับเงิน', `${paid.length} ใบ · บันทึกหรือพิมพ์เป็นหลักฐานได้`)}
      <div class="wrap">
        <p class="eyebrow">ใบล่าสุด</p>
        <a class="list-item c-cream" href="#/receipts/${latest.period}"><span class="doc">🧾</span><span class="grow"><b>${latest.label}</b><span class="sub">${latest.receipt} · ${thDate(latest.paidOn)}</span></span><span class="end"><b>${money(latest.total)} ฿</b></span><span class="chev">›</span></a>
        <div class="year"><h3>ใบเสร็จทั้งหมด</h3></div>
        ${paid.slice(1).map((b) => `<a class="list-item" href="#/receipts/${b.period}"><span class="doc">🧾</span><span class="grow"><b>${b.label}</b><span class="sub">${b.receipt} · ${thDate(b.paidOn)}</span></span><span class="end"><b>${money(b.total)} ฿</b></span><span class="chev">›</span></a>`).join('')}
      </div>`;
  }

  function receiptDetail(period) {
    const b = billBy(period);
    if (!b || !b.paidOn) return notFound('ไม่พบใบเสร็จนี้');
    const row = (name, qty, rate, amt) => `<tr><th scope="row">${name}</th><td>${money(qty)}</td><td>${money(rate, 2)}</td><td>${money(amt, 2)}</td></tr>`;
    return `${topbar('ใบเสร็จรับเงิน', '#/receipts')}
      <div class="wrap">
        <article class="paper">
          <span class="stamp">ชำระแล้ว</span>
          <div class="brand"><img src="/images/condo-one-logo.svg" alt="" width="46" height="46"><div><span class="eyebrow">ใบเสร็จรับเงิน</span><b>Condo one</b></div></div>
          <ul class="meta">
            <li>เลขที่ <b>${b.receipt}</b></li>
            <li>ห้อง <b>${esc(ROOM.number)}</b> · ${esc(ROOM.resident)}</li>
            <li>รอบบิล <b>${b.label}</b></li>
            <li>วันที่รับชำระ <b>${thDate(b.paidOn)}</b> · เงินสด</li>
          </ul>
          <table class="rc-table"><thead><tr><th scope="col">รายการ</th><th scope="col">จำนวน</th><th scope="col">อัตรา</th><th scope="col">จำนวนเงิน</th></tr></thead><tbody>
            ${row('ค่าน้ำประปา', b.water.units, b.water.rate, b.water.amount)}
            ${row('ค่าไฟฟ้า', b.electricity.units, b.electricity.rate, b.electricity.amount)}
            ${b.common ? row('ค่าส่วนกลางรายปี', b.common.area, b.common.rate, b.common.amount) : ''}
          </tbody></table>
          <div class="total"><span>รวม</span><b>${money(b.total, 2)} บาท</b></div>
          <p class="muted small">ผู้รับเงิน: เจ้าหน้าที่นิติบุคคล · ${esc(OFFICE.name)}</p>
        </article>
        <div class="no-print mt14">
          <button type="button" class="btn primary" data-action="print">🖨️ พิมพ์ใบเสร็จ / บันทึก PDF</button>
          <a class="btn ghost" href="#/history">กลับประวัติการรับชำระ</a>
        </div>
      </div>`;
  }

  // ---- 4. room ----
  function roomPage() {
    return `${topbar('ข้อมูลห้องพัก')}
      <section class="room-hero"><span class="eyebrow">ห้องที่คุณพักอาศัย</span><div class="no">${esc(ROOM.number)}</div><span class="badge paid">${esc(ROOM.status)}</span><span class="big-emoji" aria-hidden="true">🏢</span></section>
      <div class="wrap">
        <div class="facts"><div><b>ชั้น ${ROOM.floor}</b><span>ชั้น</span></div><div><b>${ROOM.area}</b><span>ตร.ม.</span></div><div><b>${thDate(ROOM.moveIn)}</b><span>วันเข้าพัก</span></div></div>
        <section class="card"><h3>ผู้พักอาศัย</h3><dl class="kv"><dt>ชื่อ</dt><dd>${esc(ROOM.resident)}</dd><dt>เบอร์โทร</dt><dd>${esc(ROOM.phone)}</dd><dt>ห้อง</dt><dd>${esc(ROOM.number)} · ชั้น ${ROOM.floor}</dd><dt>พื้นที่ใช้สอย</dt><dd>${ROOM.area} ตร.ม.</dd></dl></section>
        <section class="card"><h3>บัญชี LINE ที่เชื่อมไว้</h3><div class="row"><span class="line-av">LINE</span><span class="grow"><b>เชื่อมกับห้อง ${esc(ROOM.number)} แล้ว</b><br><span class="muted small">ตั้งแต่ ${thDate(ROOM.lineLinkedAt)} · รับบิลและใบเสร็จทาง LINE</span></span><span class="badge paid">✓</span></div></section>
        <section class="card"><h3>อัตราค่าบริการของห้อง</h3>
          <div class="lines">
            <div class="line"><span class="ico c-sky">💧</span><span class="n">ค่าน้ำ<small>เก็บทุกเดือนตามมิเตอร์</small></span><b>${RATES.water} ฿/หน่วย</b></div>
            <div class="line"><span class="ico c-cream">⚡</span><span class="n">ค่าไฟฟ้า<small>เก็บทุกเดือนตามมิเตอร์</small></span><b>${RATES.electricity} ฿/หน่วย</b></div>
            <div class="line"><span class="ico c-lilac">🏢</span><span class="n">ค่าส่วนกลางรายปี<small>${ROOM.area} ตร.ม. × ${RATES.common} บาท · เก็บในบิลธันวาคม</small></span><b>${money(ROOM.area * RATES.common)} ฿/ปี</b></div>
          </div>
          <p class="muted small my10">ค่าส่วนกลางรวมบริการ</p><div class="tags">${SERVICES.map((s) => `<span>${s}</span>`).join('')}</div>
        </section>
        <a class="btn soft" href="#/contact">ข้อมูลไม่ถูกต้อง? แจ้งสำนักงาน</a>
      </div>`;
  }

  // ---- 5. news ----
  function newsPage() {
    const [top, ...rest] = NEWS;
    return `${topbar('ข่าวสารคอนโด')}
      ${hero('news', 'ข่าวสารคอนโด', 'ประกาศจากนิติบุคคลถึงลูกบ้านทุกห้อง')}
      <div class="wrap">
        <a class="news-top block" href="#/news/${top.id}"><div class="row"><span class="badge unpaid">📌 ประกาศสำคัญ</span><span class="muted small">${thDate(top.date)}</span></div><div class="em" aria-hidden="true">${top.emoji}</div><h3>${esc(top.title)}</h3><p class="muted small mb12">${esc(top.body[0])}</p><span class="btn primary">อ่านประกาศ</span></a>
        <div class="year"><h3>ประกาศล่าสุด</h3></div>
        ${rest.map((n) => `<a class="list-item" href="#/news/${n.id}"><span class="ico ${n.color}">${n.emoji}</span><span class="grow"><b>${esc(n.title)}</b><span class="sub">${n.catLabel} · ${thDate(n.date)}</span></span>${n.unread ? '<span class="unread" aria-label="ยังไม่อ่าน"></span>' : '<span class="chev">›</span>'}</a>`).join('')}
      </div>`;
  }

  function newsDetail(id) {
    const n = NEWS.find((x) => String(x.id) === id);
    if (!n) return notFound('ไม่พบประกาศนี้');
    return `${topbar('ข่าวสารคอนโด', '#/news')}
      <div class="wrap"><article class="card article">
        <div class="row"><span class="badge info">${n.emoji} ${n.catLabel}</span><span class="muted small">${thDate(n.date, false)}</span></div>
        <h2>${esc(n.title)}</h2>
        ${n.body.map((p) => `<p>${esc(p)}</p>`).join('')}
        <div class="by"><img src="/images/condo-one-logo.svg" alt="" width="34" height="34"><span><b>${esc(OFFICE.name)}</b><br><span class="muted">ประกาศเมื่อ ${thDate(n.date, false)}</span></span></div>
      </article>
      <a class="btn soft" href="#/contact">สอบถามเกี่ยวกับประกาศนี้</a>
      <a class="btn ghost" href="#/news">ข่าวสารทั้งหมด</a></div>`;
  }

  // ---- 6. contact ----
  function bangkokHour() { return Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Bangkok' }).format(new Date())); }
  function contactPage() {
    const h = bangkokHour(), open = h >= OFFICE.openHour && h < OFFICE.closeHour;
    const hours = `${String(OFFICE.openHour).padStart(2, '0')}:00 – ${OFFICE.closeHour}:00 น.`;
    const tel = OFFICE.phone.replace(/\D/g, '');
    return `${topbar('ติดต่อนิติบุคคล')}
      <div class="wrap">
        <section class="office"><div class="em" aria-hidden="true">🎧</div><h2>${esc(OFFICE.name)}</h2><p class="muted small mt4">เจ้าหน้าที่นิติบุคคล · สอบถามบิล ใบเสร็จ และข้อมูลห้องพัก</p><a class="phone" href="tel:${tel}">${esc(OFFICE.phone)}</a><span class="open ${open ? 'yes' : 'no'}">${open ? `เปิดอยู่ · ปิด ${OFFICE.closeHour}:00 น.` : `ปิดแล้ว · เปิด ${String(OFFICE.openHour).padStart(2, '0')}:00 น.`}</span></section>
        <a class="btn primary" href="tel:${tel}">📞 โทรหาสำนักงาน</a>
        <a class="btn line" href="#/contact">💬 แชตกับนิติบุคคลใน LINE</a>
        <section class="card mt12"><h3>รายละเอียดสำนักงาน</h3>
          <dl class="kv"><dt>สถานที่</dt><dd>${esc(OFFICE.location)}</dd><dt>วันทำการ</dt><dd>${esc(OFFICE.days)}</dd><dt>เวลา</dt><dd>${hours}</dd><dt>รับชำระ</dt><dd>เงินสดที่สำนักงาน</dd></dl>
          <p class="note warm">📝 เตรียมข้อมูลก่อนติดต่อ: แจ้งห้อง ${esc(ROOM.number)} พร้อมเดือนของบิล หรือเลขที่ใบเสร็จที่ต้องการให้ตรวจสอบ</p>
        </section>
        <section class="emergency${open ? '' : ' now'}"><h3>🚨 ติดต่อฉุกเฉิน</h3><p>${open ? 'สำหรับเหตุด่วนหลัง 22:00 น. ถึง 08:00 น.' : '<b>ขณะนี้อยู่นอกเวลาทำการ</b> หากมีเหตุด่วนกดเรียกได้ทันที'}<br>เช่น น้ำรั่ว ไฟดับทั้งห้อง ติดในลิฟต์ หรือเหตุด้านความปลอดภัย</p><button type="button" class="btn red" data-action="sos">🚨 กดเรียกฉุกเฉิน</button></section>
      </div>
      <div class="sheet-bg" data-action="close"></div>
      <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sos-title"><div class="grab"></div><h3 id="sos-title">เลือกสายฉุกเฉิน</h3><p class="muted small m0">แตะเพื่อโทรออกทันที</p>
        ${OFFICE.emergencyPhone
          ? `<a class="call" href="tel:${OFFICE.emergencyPhone.replace(/\D/g, '')}"><span class="ico">🛡️</span><span class="grow"><b>รปภ. / นิติบุคคล ฉุกเฉิน</b><span class="muted small">นอกเวลาทำการ 22:00 – 08:00 น.</span></span><span class="num">${esc(OFFICE.emergencyPhone)}</span></a>`
          : '<div class="call"><span class="ico">🛡️</span><span class="grow"><b>รปภ. / นิติบุคคล ฉุกเฉิน</b><span class="muted small">รอสำนักงานยืนยันเบอร์</span></span><span class="num">—</span></div>'}
        <a class="call" href="tel:1669"><span class="ico">🚑</span><span class="grow"><b>เจ็บป่วยฉุกเฉิน</b><span class="muted small">สถาบันการแพทย์ฉุกเฉิน</span></span><span class="num">1669</span></a>
        <a class="call" href="tel:199"><span class="ico">🔥</span><span class="grow"><b>ไฟไหม้</b><span class="muted small">ดับเพลิง</span></span><span class="num">199</span></a>
        <a class="call" href="tel:191"><span class="ico">👮</span><span class="grow"><b>เหตุร้าย</b><span class="muted small">ตำรวจ</span></span><span class="num">191</span></a>
        <button type="button" class="btn ghost mt12" data-action="close">ปิด</button>
      </section>`;
  }

  function notFound(msg) { return `${topbar('ไม่พบข้อมูล')}<div class="wrap"><p class="card">${esc(msg)}</p><a class="btn soft" href="#/">กลับเมนูหลัก</a></div>`; }

  // ---- router ----
  const app = document.getElementById('app');
  function render() {
    const [page, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const views = { '': home, bills: () => billPage(arg), history: historyPage, receipts: () => (arg ? receiptDetail(arg) : receiptsPage()), room: roomPage, news: () => (arg ? newsDetail(arg) : newsPage()), contact: contactPage };
    app.innerHTML = (views[page] || home)();
    document.title = `${page ? (menu(page)?.label || 'บริการลูกบ้าน') : 'บริการลูกบ้าน'} · Condo one`;
  }
  app.addEventListener('click', (event) => {
    const el = event.target.closest('[data-action],[data-filter]');
    if (!el) return;
    if (el.dataset.filter) { historyFilter = el.dataset.filter; render(); return; }
    const sheet = app.querySelector('.sheet'), bg = app.querySelector('.sheet-bg');
    if (el.dataset.action === 'print') window.print();
    if (el.dataset.action === 'sos') { sheet.classList.add('show'); bg.classList.add('show'); }
    if (el.dataset.action === 'close') { sheet.classList.remove('show'); bg.classList.remove('show'); }
  });
  window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
  render();
}());
