(function () {
  'use strict';

  const screens = {
    bills: {
      name: 'บิลประจำเดือน',
      description: 'พบรายการค่าน้ำ ค่าไฟ (ค่าส่วนกลางเฉพาะบิลธันวาคม) พร้อมยอดรวม วันครบกำหนด และวิธีชำระเงินที่สำนักงาน',
    },
    history: {
      name: 'ประวัติการชำระ',
      description: 'ตรวจสอบการชำระเงินย้อนหลัง เลือกดูแต่ละเดือน และเช็กสถานะรายการที่ชำระแล้วได้ในหน้าเดียว',
    },
    receipts: {
      name: 'ใบเสร็จรับเงิน',
      description: 'เลือกใบเสร็จย้อนหลัง ดูรายละเอียดค่าใช้จ่าย และทดลองพิมพ์หรือบันทึกเอกสารตัวอย่าง',
    },
    room: {
      name: 'ข้อมูลห้องพัก',
      description: 'ดูข้อมูลห้องที่ผูกกับบัญชี รวมถึงข้อมูลผู้พักอาศัยและรายละเอียดที่เกี่ยวข้องกับห้องของคุณ',
    },
    announcements: {
      name: 'ข่าวสารและประกาศ',
      description: 'อ่านข่าวจากสำนักงาน กรองตามหมวดหมู่ และเปิดดูรายละเอียดประกาศที่เกี่ยวข้องกับการพักอาศัย',
    },
    contact: {
      name: 'ติดต่อสำนักงาน',
      description: 'ดูช่องทางติดต่อและเวลาทำการ พร้อมพื้นที่เตรียมคำถามไว้ก่อนติดต่อเจ้าหน้าที่',
    },
  };

  const keys = Object.keys(screens);
  const tabs = Array.from(document.querySelectorAll('[data-screen]'));
  const frame = document.getElementById('resident-frame');
  const panel = document.getElementById('preview-panel');
  const fullPage = document.getElementById('open-page');
  let current = 'bills';

  function selectScreen(key, { load = true, updateHash = true } = {}) {
    if (!Object.hasOwn(screens, key)) return;
    const screen = screens[key];
    tabs.forEach((tab) => {
      const selected = tab.dataset.screen === key;
      tab.classList.toggle('is-active', selected);
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
    });
    panel.setAttribute('aria-labelledby', `tab-${key}`);
    document.getElementById('screen-name').textContent = screen.name;
    document.getElementById('screen-count').textContent = `${String(keys.indexOf(key) + 1).padStart(2, '0')} / 06`;
    document.getElementById('screen-description').textContent = screen.description;
    fullPage.href = `${key}.html`;
    fullPage.firstChild.textContent = `เปิดหน้า${screen.name}เต็มจอ`;
    frame.title = `ตัวอย่างหน้า${screen.name}`;
    if (load && key !== current) frame.src = `${key}.html?embed=1`;
    current = key;
    if (updateHash && window.location.hash !== `#${key}`) {
      window.history.replaceState(null, '', `#${key}`);
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectScreen(tab.dataset.screen));
    tab.addEventListener('keydown', (event) => {
      const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 };
      let next;
      if (Object.hasOwn(offsets, event.key)) next = (index + offsets[event.key] + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      tabs[next].focus();
      selectScreen(tabs[next].dataset.screen);
    });
  });

  window.addEventListener('hashchange', () => selectScreen(window.location.hash.slice(1), { updateHash: false }));
  frame.addEventListener('load', () => {
    // Keep the surrounding description in step with links followed inside the preview.
    try {
      const name = new URL(frame.contentWindow.location.href).pathname.split('/').pop().replace(/\.html$/, '');
      if (Object.hasOwn(screens, name) && name !== current) selectScreen(name, { load: false });
    } catch {
      // External destinations do not expose their page state to the showcase.
    }
  });

  const initial = window.location.hash.slice(1);
  if (Object.hasOwn(screens, initial)) selectScreen(initial, { updateHash: false });
})();
