(function () {
  'use strict';

  const app = document.getElementById('app');
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  const present = value => value !== null && value !== undefined && value !== '';
  const money = value => present(value) && Number.isFinite(Number(value)) ? Number(value).toLocaleString('th-TH', { maximumFractionDigits: 2 }) : '—';
  const date = value => {
    if (!value) return '—';
    const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ? `${value}T12:00:00Z` : value);
    return Number.isNaN(parsed.getTime()) ? '—' : new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Bangkok' }).format(parsed);
  };
  // Same six entries and colours as the LINE rich menu image.
  const menu = [
    { id: 'bills', emoji: '💰', label: 'ดูบิลเดือนนี้', description: 'ยอดและวันครบกำหนด', color: 'c-mint' },
    { id: 'history', emoji: '🗓️', label: 'ประวัติชำระเงิน', description: 'รายการย้อนหลัง', color: 'c-sky', check: true },
    { id: 'receipts', emoji: '🧾', label: 'ใบเสร็จรับเงิน', description: 'หลักฐานการชำระ', color: 'c-cream' },
    { id: 'room', emoji: '🏢', label: 'ข้อมูลห้องพัก', description: 'ห้องและบัญชีของคุณ', color: 'c-lilac' },
    { id: 'announcements', emoji: '📣', label: 'ข่าวสารคอนโด', description: 'ประกาศสำหรับลูกบ้าน', color: 'c-peach' },
    { id: 'contact', emoji: '🎧', label: 'ติดต่อนิติบุคคล', description: 'ช่องทางติดต่อสำนักงาน', color: 'c-sage' }
  ];
  const nav = [{ id: 'home', label: 'หน้าหลัก' }, ...menu];
  const href = (page = 'home', id) => `/resident/${page === 'home' ? '' : `?page=${encodeURIComponent(page)}${id ? `&id=${encodeURIComponent(id)}` : ''}`}`;
  let data = null;
  let starting = false;
  let state = { page: 'home', id: null, filter: 'all' };

  function routeFromLocation() {
    const params = new URLSearchParams(window.location.search);
    const page = params.get('page');
    state.page = nav.some(item => item.id === page) ? page : 'home';
    state.id = ['bills', 'receipts', 'announcements'].includes(state.page) ? params.get('id') : null;
  }

  function accessScreen(title, description, options = {}) {
    data = null;
    document.title = `${title} · Condo one`;
    document.body.dataset.page = 'access';
    app.innerHTML = `<main class="access-screen"><img class="access-logo" src="/images/condo-one-logo.svg" alt="Condo one"><p class="eyebrow">RESIDENT SERVICES</p><h1>${esc(title)}</h1><p role="${options.loading ? 'status' : 'alert'}">${esc(description)}</p>${options.linkedInstructions ? '<ol><li>ติดต่อสำนักงานนิติบุคคลเพื่อรับรหัสผูกบัญชีแบบใช้ครั้งเดียว</li><li>ส่งรหัสนั้นในแชต LINE Official Account ของคอนโด</li><li>หลังส่งรหัสแล้ว กลับมากด “ตรวจสอบอีกครั้ง”</li></ol>' : ''}${options.office ? '<div class="access-note"><strong>สำนักงานนิติบุคคล Condo one</strong><span>เจ้าหน้าที่นิติบุคคล</span><a href="tel:0812345678">081-234-5678</a></div>' : ''}${options.retry ? `<button class="button primary" type="button" data-action="retry">${options.linkedInstructions ? 'ตรวจสอบอีกครั้ง' : 'ลองอีกครั้ง'}</button>` : ''}</main>`;
  }

  const withTimeout = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), ms))]);

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 60000);
    let response;
    try { response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal: controller.signal, ...options }); }
    finally { clearTimeout(timer); }
    let body = {};
    try { body = await response.json(); } catch { /* The status remains authoritative if the server is unavailable. */ }
    if (!response.ok) {
      const error = new Error('Resident request failed');
      error.status = response.status;
      error.code = body.error?.code || body.code;
      throw error;
    }
    return body;
  }

  function unlinked() {
    accessScreen('เชื่อม LINE กับห้องพักของคุณ', 'บัญชี LINE นี้ยังไม่ได้ผูกกับข้อมูลห้องพัก จึงยังเปิดดูบิลและข้อมูลส่วนตัวไม่ได้', { linkedInstructions: true, retry: true, office: true });
  }

  async function start() {
    if (starting) return;
    starting = true;
    accessScreen('กำลังเปิดบริการลูกบ้าน', 'กำลังตรวจสอบบัญชี LINE ของคุณ', { loading: true });
    let step = 'config';
    try {
      const config = await request('/api/resident/config');
      if (!config.enabled || !config.liffId) {
        accessScreen('บริการ LINE ยังไม่พร้อมใช้งาน', 'สำนักงานยังตั้งค่าการเชื่อมต่อไม่ครบ กรุณาติดต่อสำนักงานนิติบุคคลเพื่อตรวจสอบการเปิดบริการ', { retry: true, office: true });
        return;
      }
      if (!window.liff) throw new Error('LIFF_SDK_UNAVAILABLE');
      step = 'liff-init';
      await withTimeout(window.liff.init({ liffId: config.liffId }), 20000);
      // LIFF resolves liff.state and its redirect before the application reads navigation parameters.
      routeFromLocation();
      if (!window.liff.isLoggedIn()) {
        window.liff.login({ redirectUri: new URL(href(state.page, state.id), window.location.origin).href });
        return;
      }
      const idToken = window.liff.getIDToken();
      if (!idToken) {
        accessScreen('ยังยืนยันบัญชี LINE ไม่สำเร็จ', 'กรุณาให้สำนักงานตรวจสอบสิทธิ์ openid ของแอป LINE แล้วเปิดเมนูนี้อีกครั้ง', { retry: true, office: true });
        return;
      }
      step = 'session';
      const session = await request('/api/resident/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-csrf-token': config.csrfToken || '' },
        body: JSON.stringify({ idToken })
      });
      if (!session.linked) { unlinked(); return; }
      step = 'data';
      const incoming = await request('/api/resident/data');
      data = {
        ...incoming,
        brand: incoming.brand || 'Condo one',
        resident: incoming.resident || {},
        office: incoming.office || {},
        rates: incoming.rates || {},
        commonIncludedServices: Array.isArray(incoming.commonIncludedServices) ? incoming.commonIncludedServices : [],
        bills: Array.isArray(incoming.bills) ? incoming.bills : [],
        receipts: Array.isArray(incoming.receipts) ? incoming.receipts : [],
        announcements: Array.isArray(incoming.announcements) ? incoming.announcements : []
      };
      render();
    } catch (error) {
      if (error.status === 403 && error.code === 'NOT_LINKED') unlinked();
      else if (error.status === 401) accessScreen('กรุณาเปิดเมนูจาก LINE อีกครั้ง', 'การยืนยันตัวตนหมดอายุหรือไม่สำเร็จ กรุณาปิดหน้านี้และเปิดใหม่จากเมนูบริการลูกบ้าน', { retry: true, office: true });
      else if (error.status === 503) accessScreen('บริการยังไม่พร้อมใช้งาน', 'ระบบกำลังรอการตั้งค่าหรือไม่สามารถเชื่อมข้อมูลได้ กรุณาลองอีกครั้งหรือติดต่อสำนักงาน', { retry: true, office: true });
      else accessScreen('เปิดบริการลูกบ้านไม่สำเร็จ', `กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต แล้วลองเปิดใหม่อีกครั้ง หากยังใช้งานไม่ได้ โปรดติดต่อสำนักงาน (รหัส: ${step}${error.message === 'TIMEOUT' ? '-timeout' : ''})`, { retry: true, office: true });
    } finally { starting = false; }
  }

  // ---------- pieces shared by the six pages ----------
  const SHORT = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const shortDate = value => {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return match ? `${Number(match[3])} ${SHORT[Number(match[2]) - 1]} ${match[1]}` : '—';
  };
  const label = bill => bill.label || bill.period || 'รายการบิล';
  const isPaid = bill => bill.status === 'paid';
  const hasCommon = bill => Number(bill.common?.amount) > 0;
  const room = () => data.resident.room || '—';
  const tel = value => String(value || '').replace(/[^0-9+]/g, '');
  const link = (page, id) => `href="${href(page, id)}" data-page="${page}"${id ? ` data-id="${esc(id)}"` : ''}`;
  const emoji = item => `<span class="rm-emoji" aria-hidden="true">${item.emoji}${item.check ? '<i class="rm-check">✓</i>' : ''}</span>`;
  const topbar = (title, back = 'home', backId) => `<header class="topbar no-print"><a class="back" ${link(back, backId)} aria-label="ย้อนกลับ">‹</a><h1>${esc(title)}</h1><span class="pill">ห้อง ${esc(room())}</span></header>`;
  const hero = (id, title, text) => { const item = menu.find(entry => entry.id === id); return `<section class="page-hero ${item.color}">${emoji(item)}<div><h2>${esc(title)}</h2><p>${esc(text)}</p></div></section>`; };
  const badge = bill => isPaid(bill) ? '<span class="badge paid">✓ ชำระแล้ว</span>' : '<span class="badge unpaid">● รอชำระ</span>';
  const empty = (symbol, title, text) => `<div class="card empty"><div class="em" aria-hidden="true">${symbol}</div><h3>${esc(title)}</h3><p class="muted small">${esc(text)}</p></div>`;
  const kv = rows => `<dl class="kv">${rows.filter(([, value]) => present(value)).map(([key, value]) => `<dt>${esc(key)}</dt><dd>${esc(value)}</dd>`).join('')}</dl>`;
  function billLines(bill) {
    const water = bill.water || {}, electricity = bill.electricity || {}, common = bill.common || {};
    return `<div class="lines">
      <div class="line"><span class="ico c-sky">💧</span><span class="n">ค่าน้ำ<small>${money(water.units)} หน่วย × ${money(water.rate)} บาท</small></span><b>${money(water.amount)}</b></div>
      <div class="line"><span class="ico c-cream">⚡</span><span class="n">ค่าไฟฟ้า<small>${money(electricity.units)} หน่วย × ${money(electricity.rate)} บาท</small></span><b>${money(electricity.amount)}</b></div>
      ${hasCommon(bill) ? `<div class="line"><span class="ico c-lilac">🏢</span><span class="n">ค่าส่วนกลางรายปี<small>${money(common.area)} ตร.ม. × ${money(common.rate)} บาท</small></span><b>${money(common.amount)}</b></div>` : ''}
    </div>`;
  }

  // ---------- home: the rich menu ----------
  function home() {
    return `<section class="rm-banner"><div><p>${esc(data.brand)}</p><h1>บริการลูกบ้าน</h1><span>เลือกเมนูที่ต้องการได้เลย</span></div><img src="/images/resident-menu-buildings.svg" alt="" width="220" height="130"></section>
      <nav class="rm-grid" aria-label="เมนูบริการลูกบ้าน">${menu.map(item => `<a class="rm-card ${item.color}" ${link(item.id)}>${emoji(item)}<strong>${item.label}</strong><small>${item.description}</small></a>`).join('')}</nav>
      <button type="button" class="refresh" data-action="retry">↻ โหลดข้อมูลล่าสุด</button>`;
  }

  // ---------- 1. bill ----------
  function bills() {
    const bill = state.id ? data.bills.find(item => String(item.id) === String(state.id)) : (data.bills.find(item => !isPaid(item)) || data.bills[0]);
    const fromHistory = Boolean(state.id);
    if (!bill) return `${topbar('บิลเดือนนี้')}${hero('bills', 'บิลเดือนนี้', `ห้อง ${room()}`)}<div class="wrap">${empty('💰', 'ยังไม่มีบิล', 'เมื่อสำนักงานออกบิลแล้ว ยอดและวันครบกำหนดจะแสดงที่นี่ และแจ้งในแชต LINE')}</div>`;
    return `${topbar(fromHistory ? 'รายละเอียดบิล' : 'บิลเดือนนี้', fromHistory ? 'history' : 'home')}
      ${hero('bills', `บิลเดือน${label(bill)}`, `ออกบิล ${shortDate(bill.issueDate)} · เลขที่ ${bill.id}`)}
      <div class="wrap">
        <section class="card">
          <div class="row"><span class="eyebrow">${isPaid(bill) ? 'ยอดที่ชำระแล้ว' : 'ยอดที่ต้องชำระ'}</span>${badge(bill)}</div>
          <p class="amount">${money(bill.total)} <small>บาท</small></p>
          <p class="muted small">${isPaid(bill) ? `ชำระเมื่อ ${shortDate(bill.paidDate)}` : `กรุณาชำระภายใน <b class="warn">${shortDate(bill.dueDate)}</b>`}</p>
          ${billLines(bill)}
          <div class="total"><span>รวมทั้งสิ้น</span><b>${money(bill.total)} บาท</b></div>
          <p class="note">🏢 ${hasCommon(bill) ? 'บิลนี้รวมค่าส่วนกลางรายปีแล้ว' : 'ค่าส่วนกลางเก็บปีละครั้งในบิลเดือนธันวาคม เดือนนี้มีเฉพาะค่าน้ำและค่าไฟ'}</p>
        </section>
        <section class="card"><h3>เลขมิเตอร์</h3>${kv([['💧 น้ำ', `${money(bill.water?.previous)} → ${money(bill.water?.current)}`], ['⚡ ไฟฟ้า', `${money(bill.electricity?.previous)} → ${money(bill.electricity?.current)}`]])}</section>
        ${bill.receiptId
          ? `<a class="btn primary" ${link('receipts', bill.receiptId)}>🧾 ดูใบเสร็จรับเงิน</a>`
          : `<p class="note warm">💵 <b>วิธีชำระ</b> ชำระ${esc(data.office.paymentMethod || 'เงินสดที่สำนักงานนิติบุคคล')} ${esc(data.office.days || '')} ${esc(data.office.hours || '')} แจ้งเลขห้อง ${esc(room())} ใบเสร็จจะส่งเข้า LINE หลังชำระ</p><a class="btn soft" ${link('contact')}>สอบถามเรื่องบิลนี้</a>`}
        <a class="btn ghost" ${link('history')}>ดูประวัติชำระเงินทั้งหมด</a>
      </div>`;
  }

  // ---------- 2. history ----------
  function history() {
    const paid = data.bills.filter(isPaid), pending = data.bills.filter(bill => !isPaid(bill));
    const shown = data.bills.filter(bill => state.filter === 'all' || (state.filter === 'paid' ? isPaid(bill) : !isPaid(bill)));
    const years = [...new Set(shown.map(bill => String(bill.period || '').slice(0, 4)))];
    const sum = list => list.reduce((total, bill) => total + Number(bill.total || 0), 0);
    return `${topbar('ประวัติชำระเงิน')}
      ${hero('history', 'ประวัติชำระเงินทั้งหมด', `ห้อง ${room()} · ${data.bills.length} รอบบิล`)}
      <div class="wrap"><div class="stats">
        <div class="c-mint"><span>ชำระแล้วทั้งหมด</span><b>${money(sum(paid))} ฿</b><span>${paid.length} รายการ</span></div>
        <div class="c-peach"><span>รอชำระ</span><b>${money(sum(pending))} ฿</b><span>${pending.length} รายการ</span></div>
      </div></div>
      <div class="chips" role="group" aria-label="กรองสถานะ">${[['all', 'ทั้งหมด'], ['pending', 'รอชำระ'], ['paid', 'ชำระแล้ว']].map(([value, text]) => `<button type="button" class="chip${state.filter === value ? ' on' : ''}" data-filter="${value}" aria-pressed="${state.filter === value}">${text}</button>`).join('')}</div>
      <div class="wrap">${shown.length ? years.map(year => {
        const items = shown.filter(bill => String(bill.period || '').startsWith(year));
        return `<div class="year"><h3>ปี ${esc(year)}</h3><span class="muted small">รวม ${money(sum(items))} บาท</span></div>${items.map(bill => `<a class="list-item" ${link('bills', bill.id)}><span class="dot ${isPaid(bill) ? 'ok' : 'wait'}"></span><span class="grow"><b>${esc(label(bill))}</b><span class="sub">${isPaid(bill) ? `ชำระ ${shortDate(bill.paidDate)}${bill.receiptId ? ` · ${esc(bill.receiptId)}` : ''}` : `ครบกำหนด ${shortDate(bill.dueDate)}`}</span>${hasCommon(bill) ? '<span class="tag-common">รวมค่าส่วนกลางรายปี</span>' : ''}</span><span class="end"><b>${money(bill.total)} ฿</b>${badge(bill)}</span><span class="chev">›</span></a>`).join('')}`;
      }).join('') : empty('🗓️', 'ยังไม่มีประวัติ', data.bills.length ? 'ไม่มีรายการในสถานะนี้' : 'ประวัติจะแสดงเมื่อสำนักงานออกบิลให้ห้องของคุณ')}</div>`;
  }

  // ---------- 3. receipts ----------
  function receipts() {
    if (state.id) return receiptDetail();
    const list = data.receipts;
    const item = receipt => { const bill = data.bills.find(entry => String(entry.id) === String(receipt.billId)); return `<a class="list-item" ${link('receipts', receipt.id)}><span class="doc">🧾</span><span class="grow"><b>${esc(bill ? label(bill) : 'ใบเสร็จรับเงิน')}</b><span class="sub">${esc(receipt.id)} · ${shortDate(receipt.date)}</span></span><span class="end"><b>${money(receipt.amount)} ฿</b></span><span class="chev">›</span></a>`; };
    return `${topbar('ใบเสร็จรับเงิน')}
      ${hero('receipts', 'ใบเสร็จรับเงิน', `${list.length} ใบ · บันทึกหรือพิมพ์เป็นหลักฐานได้`)}
      <div class="wrap">${list.length ? `<p class="eyebrow">ใบล่าสุด</p>${item(list[0])}${list.length > 1 ? `<div class="year"><h3>ใบเสร็จทั้งหมด</h3></div>${list.slice(1).map(item).join('')}` : ''}` : empty('🧾', 'ยังไม่มีใบเสร็จ', 'ใบเสร็จจะแสดงหลังสำนักงานบันทึกการรับชำระ')}</div>`;
  }

  function receiptDetail() {
    const receipt = data.receipts.find(item => String(item.id) === String(state.id));
    if (!receipt) return `${topbar('ใบเสร็จรับเงิน', 'receipts')}<div class="wrap">${empty('🧾', 'ไม่พบใบเสร็จนี้', 'ตรวจสอบรายการใบเสร็จอีกครั้ง')}</div>`;
    const bill = data.bills.find(item => String(item.id) === String(receipt.billId));
    const row = (name, part) => part && present(part.amount) ? `<tr><th scope="row">${name}</th><td>${money(part.units ?? part.area)}</td><td>${money(part.rate)}</td><td>${money(part.amount)}</td></tr>` : '';
    return `${topbar('ใบเสร็จรับเงิน', 'receipts')}
      <div class="wrap">
        <article class="paper">
          <span class="stamp">ชำระแล้ว</span>
          <div class="brand"><img src="/images/condo-one-logo.svg" alt="" width="46" height="46"><div><span class="eyebrow">ใบเสร็จรับเงิน</span><b>${esc(data.brand)}</b></div></div>
          <ul class="meta">
            <li>เลขที่ <b>${esc(receipt.id)}</b></li>
            <li>ห้อง <b>${esc(room())}</b>${data.resident.name ? ` · ${esc(data.resident.name)}` : ''}</li>
            ${bill ? `<li>รอบบิล <b>${esc(label(bill))}</b></li>` : ''}
            <li>วันที่รับชำระ <b>${shortDate(receipt.date)}</b>${receipt.method ? ` · ${esc(receipt.method)}` : ''}</li>
          </ul>
          ${bill ? `<table class="rc-table"><thead><tr><th scope="col">รายการ</th><th scope="col">จำนวน</th><th scope="col">อัตรา</th><th scope="col">จำนวนเงิน</th></tr></thead><tbody>${row('ค่าน้ำประปา', bill.water)}${row('ค่าไฟฟ้า', bill.electricity)}${hasCommon(bill) ? row('ค่าส่วนกลางรายปี', bill.common) : ''}</tbody></table>` : ''}
          <div class="total"><span>รวม</span><b>${money(receipt.amount)} บาท</b></div>
          <p class="muted small">ผู้รับเงิน: เจ้าหน้าที่นิติบุคคล · ${esc(data.office.name || data.brand)}</p>
        </article>
        <div class="no-print mt14">
          <button type="button" class="btn primary" data-action="print">🖨️ พิมพ์ใบเสร็จ / บันทึก PDF</button>
          <a class="btn ghost" ${link('history')}>กลับประวัติการรับชำระ</a>
        </div>
      </div>`;
  }

  // ---------- 4. room ----------
  function roomPage() {
    const r = data.resident, rates = data.rates;
    const yearly = Number(r.area) > 0 && Number(rates.common) > 0 ? Number(r.area) * Number(rates.common) : null;
    return `${topbar('ข้อมูลห้องพัก')}
      <section class="room-hero"><span class="eyebrow">ห้องที่คุณพักอาศัย</span><div class="no">${esc(room())}</div><span class="badge paid">${esc(r.occupancy || 'พักอาศัยอยู่')}</span><span class="big-emoji" aria-hidden="true">🏢</span></section>
      <div class="wrap">
        <div class="facts"><div><b>${present(r.floor) ? `ชั้น ${esc(r.floor)}` : '—'}</b><span>ชั้น</span></div><div><b>${money(r.area)}</b><span>ตร.ม.</span></div><div><b>${r.moveIn ? shortDate(r.moveIn) : '—'}</b><span>วันเข้าพัก</span></div></div>
        <section class="card"><h3>ผู้พักอาศัย</h3>${kv([['ชื่อ', r.name], ['ห้อง', present(r.floor) ? `${room()} · ชั้น ${r.floor}` : room()], ['พื้นที่ใช้สอย', present(r.area) ? `${money(r.area)} ตร.ม.` : null]])}</section>
        <section class="card"><h3>บัญชี LINE ที่เชื่อมไว้</h3><div class="row"><span class="line-av">LINE</span><span class="grow"><b>เชื่อมกับห้อง ${esc(room())} แล้ว</b><br><span class="muted small">${r.linkedAt ? `ตั้งแต่ ${shortDate(r.linkedAt)} · ` : ''}รับบิลและใบเสร็จทาง LINE</span></span><span class="badge paid">✓</span></div></section>
        <section class="card"><h3>อัตราค่าบริการของห้อง</h3>
          <div class="lines">
            <div class="line"><span class="ico c-sky">💧</span><span class="n">ค่าน้ำ<small>เก็บทุกเดือนตามมิเตอร์</small></span><b>${money(rates.water)} ฿/หน่วย</b></div>
            <div class="line"><span class="ico c-cream">⚡</span><span class="n">ค่าไฟฟ้า<small>เก็บทุกเดือนตามมิเตอร์</small></span><b>${money(rates.electricity)} ฿/หน่วย</b></div>
            <div class="line"><span class="ico c-lilac">🏢</span><span class="n">ค่าส่วนกลางรายปี<small>${money(r.area)} ตร.ม. × ${money(rates.common)} บาท · เก็บในบิลธันวาคม</small></span><b>${yearly ? `${money(yearly)} ฿/ปี` : '—'}</b></div>
          </div>
          ${data.commonIncludedServices.length ? `<p class="muted small my10">ค่าส่วนกลางรวมบริการ</p><div class="tags">${data.commonIncludedServices.map(item => `<span>${esc(item)}</span>`).join('')}</div>` : ''}
        </section>
        <section class="card common-fee" aria-labelledby="fee-title">
          <h3 id="fee-title">ค่าส่วนกลางคิดอย่างไร</h3>
          <p>ทุกห้องร่วมกันจ่ายค่าดูแลอาคารตามพื้นที่ห้อง ${Number.isFinite(Number(rates.common)) && Number(rates.common) > 0 ? `ในอัตรา <strong>${money(rates.common)} บาทต่อ ตร.ม. ต่อปี</strong>` : 'ตามอัตราที่นิติบุคคลกำหนด'} อัตรานี้รวมหลายบริการไว้ด้วยกัน</p>
          <dl>
            <dt>ความสะอาดและการเก็บขยะ</dt>
            <dd>ค่าจ้างแม่บ้านทำความสะอาดโถงและทางเดิน รวมถึงค่าจัดเก็บและขนขยะ</dd>
            <dt>การรักษาความปลอดภัย</dt>
            <dd>ค่าจ้าง รปภ. ตรวจตราอาคารและดูแลทางเข้าออก</dd>
            <dt>สระว่ายน้ำและฟิตเนส</dt>
            <dd>ค่าตรวจคุณภาพน้ำ ดูแลระบบกรองน้ำ และบำรุงรักษาเครื่องออกกำลังกาย</dd>
            <dt>ตัวอย่างค่าใช้จ่ายอื่น ๆ</dt>
            <dd>ค่าไฟทางเดิน ค่าน้ำที่ใช้ทำความสะอาดพื้นที่ส่วนกลาง และค่าตรวจเช็กลิฟต์</dd>
          </dl>
          <p class="muted small">ค่าน้ำและค่าไฟในห้องคิดแยกตามมิเตอร์ของแต่ละห้อง</p>
        </section>
        <a class="btn soft" ${link('contact')}>ข้อมูลไม่ถูกต้อง? แจ้งสำนักงาน</a>
      </div>`;
  }

  // ---------- 5. announcements ----------
  function announcements() {
    if (state.id) {
      const news = data.announcements.find(item => String(item.id) === String(state.id));
      if (!news) return `${topbar('ข่าวสารคอนโด', 'announcements')}<div class="wrap">${empty('📣', 'ไม่พบประกาศนี้', 'ประกาศนี้อาจไม่ได้เปิดแสดงแล้ว')}</div>`;
      const paragraphs = Array.isArray(news.paragraphs) && news.paragraphs.length ? news.paragraphs : [news.summary || ''];
      return `${topbar('ข่าวสารคอนโด', 'announcements')}
        <div class="wrap"><article class="card article">
          <div class="row"><span class="badge info">📣 ${esc(news.categoryLabel || 'ประกาศ')}</span><span class="muted small">${date(news.date)}</span></div>
          <h2>${esc(news.title)}</h2>
          ${paragraphs.map(text => `<p>${esc(text)}</p>`).join('')}
          <div class="by"><img src="/images/condo-one-logo.svg" alt="" width="34" height="34"><span><b>${esc(data.office.name || data.brand)}</b><br><span class="muted">ประกาศเมื่อ ${date(news.date)}</span></span></div>
        </article>
        <a class="btn soft" ${link('contact')}>สอบถามเกี่ยวกับประกาศนี้</a>
        <a class="btn ghost" ${link('announcements')}>ข่าวสารทั้งหมด</a></div>`;
    }
    const [top, ...rest] = data.announcements;
    return `${topbar('ข่าวสารคอนโด')}
      ${hero('announcements', 'ข่าวสารคอนโด', 'ประกาศจากนิติบุคคลถึงลูกบ้านทุกห้อง')}
      <div class="wrap">${top ? `<a class="news-top block" ${link('announcements', top.id)}><div class="row"><span class="badge unpaid">📌 ล่าสุด</span><span class="muted small">${shortDate(top.date)}</span></div><div class="em" aria-hidden="true">📣</div><h3>${esc(top.title)}</h3><p class="muted small mb12">${esc(top.summary || '')}</p><span class="btn primary">อ่านประกาศ</span></a>
        ${rest.length ? `<div class="year"><h3>ประกาศก่อนหน้า</h3></div>${rest.map(news => `<a class="list-item" ${link('announcements', news.id)}><span class="ico c-peach">📣</span><span class="grow"><b>${esc(news.title)}</b><span class="sub">${esc(news.categoryLabel || 'ประกาศ')} · ${shortDate(news.date)}</span></span><span class="chev">›</span></a>`).join('')}` : ''}` : empty('📣', 'ยังไม่มีประกาศ', 'ประกาศจากสำนักงานนิติบุคคลจะแสดงที่นี่')}</div>`;
  }

  // ---------- 6. contact ----------
  const bangkokHour = () => Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Bangkok' }).format(new Date()));
  function officeWindow() {
    const match = /(\d{1,2})[:.]\d{2}\s*[–-]\s*(\d{1,2})[:.]\d{2}/.exec(String(data.office.hours || ''));
    return match ? [Number(match[1]), Number(match[2])] : [8, 22];
  }
  function contact() {
    const office = data.office;
    const [openHour, closeHour] = officeWindow();
    const hour = bangkokHour(), open = hour >= openHour && hour < closeHour;
    const pad = value => String(value).padStart(2, '0');
    const phone = tel(office.phone), sos = tel(office.emergencyPhone);
    const call = (href, icon, title, sub, number) => `<a class="call" href="tel:${href}"><span class="ico">${icon}</span><span class="grow"><b>${title}</b><span class="muted small">${sub}</span></span><span class="num">${esc(number)}</span></a>`;
    return `${topbar('ติดต่อนิติบุคคล')}
      <div class="wrap">
        <section class="office"><div class="em" aria-hidden="true">🎧</div><h2>${esc(office.name || `สำนักงานนิติบุคคล ${data.brand}`)}</h2><p class="muted small mt4">${esc(office.contactName || 'เจ้าหน้าที่นิติบุคคล')} · ${esc(office.contactNameStatus || 'สอบถามบิล ใบเสร็จ และข้อมูลห้องพัก')}</p>${phone ? `<a class="phone" href="tel:${phone}">${esc(office.phone)}</a>` : ''}<span class="open ${open ? 'yes' : 'no'}">${open ? `เปิดอยู่ · ปิด ${pad(closeHour)}:00 น.` : `ปิดแล้ว · เปิด ${pad(openHour)}:00 น.`}</span></section>
        ${phone ? `<a class="btn primary" href="tel:${phone}">📞 โทรหาสำนักงาน</a>` : ''}
        <section class="card mt12"><h3>รายละเอียดสำนักงาน</h3>
          ${kv([['สถานที่', office.location], ['วันทำการ', office.days], ['เวลา', office.hours], ['รับชำระ', office.paymentMethod]])}
          <p class="note warm">📝 เตรียมข้อมูลก่อนติดต่อ: แจ้งห้อง ${esc(room())} พร้อมเดือนของบิล หรือเลขที่ใบเสร็จที่ต้องการให้ตรวจสอบ</p>
        </section>
        <section class="emergency${open ? '' : ' now'}"><h3>🚨 ติดต่อฉุกเฉิน</h3><p>${open ? `สำหรับเหตุด่วนหลัง ${pad(closeHour)}:00 น. ถึง ${pad(openHour)}:00 น.` : '<b>ขณะนี้อยู่นอกเวลาทำการ</b> หากมีเหตุด่วนกดเรียกได้ทันที'}<br>เช่น น้ำรั่ว ไฟดับทั้งห้อง ติดในลิฟต์ หรือเหตุด้านความปลอดภัย</p><button type="button" class="btn red" data-action="sos">🚨 กดเรียกฉุกเฉิน</button></section>
      </div>
      <div class="sheet-bg" data-action="close"></div>
      <section class="sheet" role="dialog" aria-modal="true" aria-labelledby="sos-title"><div class="grab"></div><h3 id="sos-title">เลือกสายฉุกเฉิน</h3><p class="muted small m0">แตะเพื่อโทรออกทันที</p>
        ${sos ? call(sos, '🛡️', 'รปภ. / นิติบุคคล ฉุกเฉิน', `นอกเวลาทำการ ${pad(closeHour)}:00 – ${pad(openHour)}:00 น.`, office.emergencyPhone) : ''}
        ${call('1669', '🚑', 'เจ็บป่วยฉุกเฉิน', 'สถาบันการแพทย์ฉุกเฉิน', '1669')}
        ${call('199', '🔥', 'ไฟไหม้', 'ดับเพลิง', '199')}
        ${call('191', '👮', 'เหตุร้าย', 'ตำรวจ', '191')}
        <button type="button" class="btn ghost mt12" data-action="close">ปิด</button>
      </section>`;
  }

  // ---------- render and navigation ----------
  function render() {
    if (!data) return;
    document.body.dataset.page = state.page;
    const current = nav.find(item => item.id === state.page) || nav[0];
    document.title = `${current.id === 'home' ? 'บริการลูกบ้าน' : current.label} · ${data.brand}`;
    const views = { home, bills, history, receipts, room: roomPage, announcements, contact };
    app.innerHTML = (views[state.page] || home)();
  }

  app.addEventListener('click', event => {
    const target = event.target.closest('a[data-page],[data-action],button[data-filter]');
    if (!target) return;
    if (target.dataset.page && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      state.page = target.dataset.page;
      state.id = target.dataset.id || null;
      window.history.pushState(null, '', href(state.page, state.id));
      render();
      window.scrollTo(0, 0);
      return;
    }
    const action = target.dataset.action;
    if (action === 'retry') start();
    else if (action === 'print') window.print();
    else if (action === 'sos' || action === 'close') {
      app.querySelector('.sheet')?.classList.toggle('show', action === 'sos');
      app.querySelector('.sheet-bg')?.classList.toggle('show', action === 'sos');
    } else if (target.dataset.filter) { state.filter = target.dataset.filter; render(); }
  });
  window.addEventListener('popstate', () => { routeFromLocation(); render(); window.scrollTo(0, 0); });
  start();
})();
