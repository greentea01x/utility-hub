(function () {
  'use strict';
  const data = window.ResidentData;
  const views = window.ResidentViews;
  const page = document.body.dataset.page || 'home';
  const params = new URLSearchParams(location.search);
  const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => Number(value).toLocaleString('th-TH');
  const storageKey = 'condoOne.residentPreview.v2.';
  const read = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(storageKey + key)); return Array.isArray(value) ? value : fallback; } catch { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(storageKey + key, JSON.stringify(value)); return true; } catch { return false; } };
  const iconPaths = {
    home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z"/>',
    bill:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 7h6M9 11h6M9 15h3"/>',
    history:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18M7 14h3M7 17h3M14 14h3"/>',
    receipt:'<path d="M5 3h10l4 4v14H5Z"/><path d="M14 3v5h5M8 12h8M8 16h5"/>',
    room:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 7h1M14 7h1M9 11h1M14 11h1M10 21v-6h4v6"/>',
    news:'<path d="m3 10 14-5v14L3 14Z"/><path d="m6 15 2 6h3l-2-5M21 8v8"/>',
    contact:'<path d="M4 13v-1a8 8 0 0 1 16 0v1M4 12H3v6h4v-6Zm16 0h1v6h-4v-6ZM20 18c0 3-4 3-7 3"/>',
    arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
    back:'<path d="m14 6-6 6 6 6"/>',
    check:'<path d="m5 12 4 4L19 6"/>',
    water:'<path d="M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12Z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
    electric:'<path d="m13 2-9 12h7l-1 8 10-13h-7Z"/>',
    phone:'<path d="m5 3 4 1 1 5-3 2a14 14 0 0 0 6 6l2-3 5 1 1 4c-1 3-7 3-12-2S2 4 5 3Z"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/>',
    pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2"/>',
    user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>'
  };
  const icon = name => `<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name]||iconPaths.room}</svg>`;
  window.ResidentIcon=icon;
  if(params.get('embed')==='1') document.body.classList.add('is-embedded');
  const menu = [
    {id:'bills',icon:'bill', emoji: '💰',label:'ดูบิลเดือนนี้',description:'ยอดและวันครบกำหนด',color:'mint'},
    {id:'history',icon:'history', emoji: '🗓️',label:'ประวัติชำระเงิน',description:'รายการย้อนหลัง',color:'blue'},
    {id:'receipts',icon:'receipt', emoji: '🧾',label:'ใบเสร็จรับเงิน',description:'หลักฐานการชำระ',color:'cream'},
    {id:'room',icon:'room', emoji: '🏢',label:'ข้อมูลห้องพัก',description:'ห้องและบัญชีของคุณ',color:'lavender'},
    {id:'announcements',icon:'news', emoji: '📣',label:'ข่าวสารคอนโด',description:'ประกาศสำหรับลูกบ้าน',color:'peach'},
    {id:'contact',icon:'contact', emoji: '🎧',label:'ติดต่อนิติบุคคล',description:'ช่องทางติดต่อสำนักงาน',color:'sage'}
  ];
  const nav = [{id:'home',icon:'home',label:'หน้าหลัก'},...menu];
  const href = id => id === 'home' ? 'index.html' : `${id}.html`;
  const state = {
    billPeriod: params.get('period') || data.bills[0].period, historyFilter:'all', historySearch:'',
    announcementCategory:'all', readAnnouncements:read('readAnnouncements',[]),
    receiptId:params.get('id'),contactTopic:['bill','receipt','room','other'].includes(params.get('topic')) ? params.get('topic') : 'bill'
  };

  const header = `<a href="#page-content" class="skip-link">ข้ามไปยังเนื้อหา</a><div class="prototype-banner"><span class="prototype-dot" aria-hidden="true"></span><span>ต้นแบบบริการลูกบ้าน · ข้อมูลตัวอย่าง</span><a href="showcase.html">ดูแบบทั้ง 6 เมนู ${icon('arrow')}</a></div><header class="topbar"><a class="brand-link" href="index.html"><img class="brand-logo" src="../images/condo-one-logo.svg" alt=""><span><span class="brand-name">${esc(data.brand)}</span><span class="brand-subtitle">RESIDENT SERVICES</span></span></a><div class="topbar-right"><span class="room-pill">${icon('room')} ห้อง ${esc(data.resident.room)}</span></div></header>`;
  const sidebar = `<aside class="sidebar"><p class="nav-label">บ้านของคุณ ดูแลง่ายขึ้น</p><nav class="side-nav" aria-label="เมนูบริการลูกบ้าน">${nav.map(item=>`<a class="nav-link${page===item.id?' active':''}" href="${href(item.id)}"${page===item.id?' aria-current="page"':''}>${icon(item.icon)}${item.label}${page===item.id?'<span class="nav-active-dot"></span>':''}</a>`).join('')}</nav><div class="sidebar-help">${icon('contact')}<strong>มีเรื่องให้เราช่วยดูแล?</strong><span>สำนักงานนิติบุคคล ${esc(data.brand)}</span><a href="contact.html">ดูข้อมูลติดต่อ ${icon('arrow')}</a></div></aside>`;
  const mobile = `<nav class="mobile-nav" aria-label="เมนูหลักบนมือถือ">${[nav[0],menu[0],menu[4],menu[5]].map(item=>`<a href="${href(item.id)}" class="${page===item.id?'active':''}"${page===item.id?' aria-current="page"':''}>${icon(item.icon)}<span>${{home:'หน้าหลัก',bills:'บิลของฉัน',announcements:'ข่าวสาร',contact:'ติดต่อ'}[item.id]}</span></a>`).join('')}</nav>`;
  document.getElementById('app').innerHTML = `${header}<div class="app-layout">${sidebar}<main id="page-content" class="content" tabindex="-1"></main></div>${mobile}<dialog id="announcement-dialog" aria-labelledby="announcement-dialog-title"><div class="dialog-top"><span>ข่าวสารจากนิติบุคคล</span><button type="button" class="dialog-close" data-action="close-dialog" aria-label="ปิดประกาศ">×</button></div><div class="dialog-body"></div><div class="dialog-actions"><button type="button" class="button primary" data-action="mark-read">รับทราบแล้ว</button></div></dialog><div class="toast" role="status" aria-live="polite"></div>`;
  const main = document.getElementById('page-content');
  const dialog = document.getElementById('announcement-dialog');
  let dialogId = null;
  let dialogSource = null;
  let toastTimer;
  const toast = text => { const el=document.querySelector('.toast'); el.textContent=text; clearTimeout(toastTimer); toastTimer=setTimeout(()=>{el.textContent='';},3600); };
  const footer = `<footer class="page-footer"><span>Condo one · ข้อมูลตัวอย่างสำหรับแสดงหน้าจอ</span><a href="showcase.html"${params.get('embed')==='1'?' target="_top"':''}>ดูแบบทั้ง 6 เมนู</a></footer>`;

  function home() {
    const current = data.bills[0], news=data.announcements[0];
    return `<section class="home-greeting"><div><p class="eyebrow">ยินดีต้อนรับกลับบ้าน</p><h1>สวัสดี คุณลูกบ้าน</h1><p>ห้อง ${esc(data.resident.room)} ที่ ${esc(data.brand)}</p></div><span class="linked-badge">${icon('check')} ผูกบัญชีแล้ว</span></section><section class="hero"><div class="hero-copy"><p class="eyebrow">YOUR HOME, SIMPLIFIED</p><h2>ทุกเรื่องของบ้าน<br>อยู่ใกล้แค่ปลายนิ้ว</h2><p>บริการสำหรับลูกบ้าน Condo one</p></div><img class="hero-art" src="../images/login-residence-panorama.jpg" alt="ภาพประกอบอาคารพักอาศัย"></section><section class="home-bill" aria-label="บิลที่รอชำระ"><div class="home-bill-copy"><span class="home-bill-icon">${icon('bill')}</span><div><h3>${esc(current.label)}</h3><p>กำหนดชำระ 30 พฤศจิกายน 2026</p></div><span class="badge pending">รอชำระ</span></div><div class="home-bill-right"><span class="home-total">${money(current.total)}<small>บาท</small></span><a class="button primary" href="bills.html">ดูบิลเดือนนี้ ${icon('arrow')}</a></div></section><section aria-labelledby="services-title"><div class="menu-banner"><div><p>${esc(data.brand)}</p><h2 id="services-title">บริการลูกบ้าน</h2><span>เลือกเมนูที่ต้องการได้เลย</span></div><img src="/images/resident-menu-buildings.svg" alt="" width="220" height="130"></div><div class="menu-grid">${menu.map(item=>`<a class="menu-card ${item.color}" href="${href(item.id)}"><span class="menu-arrow">${icon('arrow')}</span><span class="menu-icon menu-emoji" aria-hidden="true">${item.emoji}${item.id === 'history' ? '<i class="menu-check">✓</i>' : ''}</span><strong>${item.label}</strong><small>${item.description}</small></a>`).join('')}</div></section><div class="home-lower"><section class="panel mini-story"><span class="story-icon">${icon('news')}</span><div><p class="eyebrow">ข่าวสารล่าสุด</p><h3>${esc(news.title)}</h3><p>${esc(news.summary)}</p><a class="text-link" href="announcements.html?announcement=${esc(news.id)}">อ่านรายละเอียด ${icon('arrow')}</a></div></section><section class="panel mini-story office-mini"><span class="story-icon">${icon('contact')}</span><div><h3>มีเรื่องให้เราช่วยดูแล?</h3><p>${esc(data.office.name)}</p><a class="text-link" href="contact.html">ติดต่อสำนักงาน ${icon('arrow')}</a></div></section></div>`;
  }

  function decision() {
    return `<header class="page-heading"><p class="eyebrow">บันทึกการเลือกแบบ · 16 ตุลาคม 2026</p><h1 class="page-title">แบบที่เลือกใช้สำหรับลูกบ้าน</h1><p class="page-description">เก็บต้นแบบนี้ไว้เป็นแนวทางสำหรับพัฒนาระบบผู้พักอาศัยผ่าน LINE ต่อไป</p></header><div class="notice success"><strong>สถานะ: เลือกใช้เป็นแบบสำหรับพัฒนาต่อไป</strong><p>ใช้เมนูสีพาสเทล 6 ช่อง พร้อมภาพอาคารและอิโมจิ โดยเน้นใช้งานผ่านมือถือ</p></div><section class="panel"><h2>เมื่อกดแต่ละเมนู จะพบอะไร</h2><div class="table-wrap"><table class="data-table"><thead><tr><th>เมนู</th><th>เนื้อหาและการทำงานในต้นแบบ</th></tr></thead><tbody>${[
      ['bills','💰 ดูบิลเดือนนี้','ยอดรวม รายการค่าน้ำ ค่าไฟ (ค่าส่วนกลางรายปีเฉพาะบิลธันวาคม) เลขมิเตอร์ และวิธีชำระเงินสด'],
      ['history','🗓️ ประวัติชำระเงิน','ค้นหาเดือน กรองสถานะ เปิดใบเสร็จ และดาวน์โหลดข้อมูลตัวอย่างเป็น CSV'],
      ['receipts','🧾 ใบเสร็จรับเงิน','เลือกใบเสร็จย้อนหลัง เปิดรายละเอียด และพิมพ์หรือบันทึก PDF ผ่านเบราว์เซอร์'],
      ['room','🏢 ข้อมูลห้องพัก','ข้อมูลห้อง 26/01 พื้นที่ อาคาร ชั้น และสถานะการผูกบัญชีตัวอย่าง'],
      ['announcements','📣 ข่าวสารคอนโด','กรองหมวดประกาศ อ่านรายละเอียด และทำเครื่องหมายรับทราบ'],
      ['contact','🎧 ติดต่อนิติบุคคล','ดูเวลาทำการ ที่ตั้งสำนักงาน และบันทึกคำถามตัวอย่างในเบราว์เซอร์']
    ].map(([id,label,detail])=>`<tr><td><a href="${id}.html">${label}</a></td><td>${detail}</td></tr>`).join('')}</tbody></table></div></section><div class="two-column"><section class="panel"><h2>ขอบเขตภาคเรียนนี้</h2><p>เน้นระบบภายในสำนักงานที่พัฒนาแล้ว ตั้งแต่เข้าสู่ระบบ ดูข้อมูลห้อง จดมิเตอร์ จัดการบิล รับชำระเงินสด และออกใบเสร็จ</p></section><section class="panel"><h2>ส่วนที่จะพัฒนาต่อไป</h2><p>เว็บสำหรับลูกบ้านและเมนู LINE ตามต้นแบบนี้ การยืนยันตัวตน การจำกัดข้อมูลตามห้อง และการเชื่อมข้อมูลจริงกับระบบสำนักงาน</p></section></div><p class="notice">ต้นแบบใช้ข้อมูลสมมติ ไม่มีการส่งข้อความ LINE รับชำระเงิน หรือส่งคำถามถึงเจ้าหน้าที่ ใช้ชื่อ Condo one ตามที่กำหนดสำหรับการนำเสนอ</p><div class="button-row"><a class="button primary" href="index.html">ลองใช้งานต้นแบบ</a><a class="button secondary" href="design-decision.json" download>ดาวน์โหลดบันทึกแบบ JSON</a><a class="button ghost" href="README.md">เปิดรายละเอียดสำหรับพัฒนาต่อ</a></div>`;
  }

  function render() {
    main.innerHTML = (page==='home'?home():page==='decision'?decision():views[page]?views[page](data,state):home()) + footer;
    if(page==='history') {
      const headers=[...main.querySelectorAll('.data-table thead th')].map(cell=>cell.textContent);
      main.querySelectorAll('.data-table tbody tr').forEach(row=>[...row.children].forEach((cell,index)=>{if(index>0)cell.dataset.label=headers[index];}));
    }
    if(page==='contact') showSavedQuestion();
  }
  function showSavedQuestion() {
    const saved = read('inquiries',[]);
    const target = document.getElementById('contact-result');
    if(!target || !saved.length) return;
    const item = saved[saved.length-1];
    target.innerHTML = `<div class="saved-question"><strong>คำถามตัวอย่างล่าสุดที่บันทึกไว้</strong><p>${esc(item.message)}</p><p class="muted">${esc(item.label)} · เก็บไว้เฉพาะเบราว์เซอร์นี้ ยังไม่ได้ส่งถึงสำนักงาน</p><button class="button ghost" type="button" data-action="clear-inquiry">ลบคำถามตัวอย่าง</button></div>`;
  }
  function openAnnouncement(id, source) {
    if(!data.announcements.some(item=>item.id===id)) return;
    dialogId=id; dialogSource=source || null;
    dialog.querySelector('.dialog-body').innerHTML=views.announcementDetail(data,id);
    dialog.showModal();
  }
  function filteredBills() {
    const q=state.historySearch.trim().toLocaleLowerCase('th-TH');
    return data.bills.filter(bill=>(state.historyFilter==='all'||bill.status===state.historyFilter)&&(!q||`${bill.label} ${bill.id} ${bill.total}`.toLocaleLowerCase('th-TH').includes(q)));
  }
  function exportHistory() {
    const rows=[['เดือน','เลขที่บิล','ยอดรวม (บาท)','สถานะ','วันที่ชำระ','เลขที่ใบเสร็จ'],...filteredBills().map(bill=>[bill.label,bill.id,bill.total,bill.status==='paid'?'ชำระแล้ว':'รอชำระ',bill.paidDate||'',bill.receiptId||''])];
    const csv='\uFEFF'+rows.map(row=>row.map(value=>`"${String(value).replaceAll('"','""')}"`).join(',')).join('\r\n');
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download=`room-${data.resident.room.replace('/','-')}-payment-history-demo.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    toast('ดาวน์โหลดข้อมูลตัวอย่างตามตัวกรองแล้ว');
  }

  document.addEventListener('click', event=>{
    const anchor=event.target.closest('a[href]');
    if(anchor && params.get('embed')==='1' && !anchor.hasAttribute('download')) {
      const target=new URL(anchor.href,location.href);
      if(target.origin===location.origin && target.pathname.includes('/resident-preview/') && !target.pathname.endsWith('showcase.html') && !target.hash) {
        target.searchParams.set('embed','1');anchor.href=target.href;
      }
    }
    const trigger=event.target.closest('button[data-action],button[data-history-filter],button[data-announcement-category]');
    if(!trigger) return;
    if(trigger.dataset.historyFilter){state.historyFilter=trigger.dataset.historyFilter;render();main.querySelector(`[data-history-filter="${state.historyFilter}"]`).focus({preventScroll:true});return;}
    if(trigger.dataset.announcementCategory){state.announcementCategory=trigger.dataset.announcementCategory;render();main.querySelector(`[data-announcement-category="${state.announcementCategory}"]`).focus({preventScroll:true});return;}
    switch(trigger.dataset.action){
      case 'export-history':exportHistory();break;
      case 'print-receipt':window.print();break;
      case 'announcement':openAnnouncement(trigger.dataset.id,trigger);break;
      case 'close-dialog':dialog.close();break;
      case 'mark-read':{
        if(!state.readAnnouncements.includes(dialogId)) state.readAnnouncements.push(dialogId);
        const persisted=save('readAnnouncements',state.readAnnouncements);
        const id=dialogId;dialog.close();render();main.querySelector(`[data-action="announcement"][data-id="${id}"]`)?.focus({preventScroll:true});toast(persisted?'ทำเครื่องหมายว่าอ่านแล้ว':'ทำเครื่องหมายว่าอ่านแล้วในหน้านี้');break;
      }
      case 'clear-inquiry':{
        if(save('inquiries',[])){document.getElementById('contact-result').replaceChildren();toast('ลบคำถามตัวอย่างแล้ว');}else toast('เบราว์เซอร์ไม่อนุญาตให้แก้ไขข้อมูลที่บันทึก');break;
      }
    }
  });
  dialog.addEventListener('close',()=>{if(dialogSource?.isConnected)dialogSource.focus({preventScroll:true});});
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
  document.addEventListener('change',event=>{if(event.target.id==='bill-period'){state.billPeriod=event.target.value;render();document.getElementById('bill-period').focus({preventScroll:true});}});
  document.addEventListener('input',event=>{if(event.target.id==='history-search'){const caret=event.target.selectionStart;state.historySearch=event.target.value;render();const input=document.getElementById('history-search');input.focus({preventScroll:true});if(caret!==null)input.setSelectionRange(caret,caret);}});
  document.addEventListener('submit',event=>{
    if(event.target.id!=='contact-form')return;event.preventDefault();
    const form=event.target;const message=form.elements.message.value.trim();
    if(!message){form.elements.message.setCustomValidity('กรุณาระบุคำถามก่อนบันทึก');form.elements.message.reportValidity();form.elements.message.addEventListener('input',()=>form.elements.message.setCustomValidity(''),{once:true});return;}
    if(!form.checkValidity())return;
    const topic=form.elements.topic;const entries=read('inquiries',[]).slice(-4);
    entries.push({topic:topic.value,label:topic.selectedOptions[0].textContent,message,createdAt:new Date().toISOString(),room:data.resident.room});
    if(save('inquiries',entries)){form.elements.message.value='';showSavedQuestion();toast('บันทึกคำถามตัวอย่างแล้ว ยังไม่ได้ส่งถึงสำนักงาน');}else toast('เบราว์เซอร์ไม่อนุญาตให้บันทึก กรุณาคัดลอกข้อความเก็บไว้');
  });
  render();
  if(page==='announcements'&&params.has('announcement'))openAnnouncement(params.get('announcement'),null);
}());
