(function () {
  'use strict';

  window.ResidentData = {
    brand: 'Condo one',
    simulationDate: '2026-11-18',
    isDemo: true,
    demoLabel: 'ข้อมูลตัวอย่างสำหรับต้นแบบ ไม่ใช่รายการหรือประวัติจริง',
    rates: { water: 18, electricity: 7, common: 60, commonPeriod: 'month' },
    commonIncludedServices: ['ฟิตเนส', 'สระว่ายน้ำ', 'ค่าทิ้งขยะ', 'ค่าแม่บ้าน', 'ค่ารักษาความปลอดภัย'],
    resident: {
      name: 'ผู้พักอาศัยตัวอย่าง',
      room: '26/01',
      building: 'A (ตัวอย่าง)',
      floor: '1 (ตัวอย่าง)',
      area: 35,
      occupancy: 'พักอาศัยอยู่ · ตัวอย่าง',
      linkedAt: '2026-11-01',
      lineLinked: true
    },
    office: {
      name: 'สำนักงานนิติบุคคล Condo one',
      contactName: 'เจ้าหน้าที่นิติบุคคล',
      contactNameStatus: 'สอบถามบิล ใบเสร็จ และข้อมูลห้องพัก',
      phone: '081-234-5678',
      phoneConfirmed: true,
      location: 'รอยืนยันที่ตั้งสำนักงาน',
      days: 'รอยืนยันวันทำการ',
      hours: 'รอยืนยันเวลาทำการ',
      paymentMethod: 'เงินสดที่สำนักงานนิติบุคคล'
    },
    bills: [
      {
        id: 'DEMO-BILL-202611-2601', period: '2026-11', label: 'พฤศจิกายน 2026',
        status: 'pending', issueDate: '2026-11-01', dueDate: '2026-11-30',
        paidDate: null, total: 2770, receiptId: null,
        water: { previous: 1250, current: 1260, units: 10, rate: 18, amount: 180 },
        electricity: { previous: 5280, current: 5350, units: 70, rate: 7, amount: 490 },
        common: { area: 35, rate: 60, amount: 2100 }
      },
      {
        id: 'DEMO-BILL-202610-2601', period: '2026-10', label: 'ตุลาคม 2026',
        status: 'paid', issueDate: '2026-10-01', dueDate: '2026-10-31',
        paidDate: '2026-10-26', total: 2717, receiptId: 'DEMO-REC-202610-001',
        water: { previous: 1241, current: 1250, units: 9, rate: 18, amount: 162 },
        electricity: { previous: 5215, current: 5280, units: 65, rate: 7, amount: 455 },
        common: { area: 35, rate: 60, amount: 2100 }
      },
      {
        id: 'DEMO-BILL-202609-2601', period: '2026-09', label: 'กันยายน 2026',
        status: 'paid', issueDate: '2026-09-01', dueDate: '2026-09-30',
        paidDate: '2026-09-24', total: 2700, receiptId: 'DEMO-REC-202609-001',
        water: { previous: 1231, current: 1241, units: 10, rate: 18, amount: 180 },
        electricity: { previous: 5155, current: 5215, units: 60, rate: 7, amount: 420 },
        common: { area: 35, rate: 60, amount: 2100 }
      },
      {
        id: 'DEMO-BILL-202608-2601', period: '2026-08', label: 'สิงหาคม 2026',
        status: 'paid', issueDate: '2026-08-01', dueDate: '2026-08-31',
        paidDate: '2026-08-25', total: 2753, receiptId: 'DEMO-REC-202608-001',
        water: { previous: 1220, current: 1231, units: 11, rate: 18, amount: 198 },
        electricity: { previous: 5090, current: 5155, units: 65, rate: 7, amount: 455 },
        common: { area: 35, rate: 60, amount: 2100 }
      }
    ],
    receipts: [
      { id: 'DEMO-REC-202610-001', billId: 'DEMO-BILL-202610-2601', date: '2026-10-26', amount: 2717, method: 'เงินสด' },
      { id: 'DEMO-REC-202609-001', billId: 'DEMO-BILL-202609-2601', date: '2026-09-24', amount: 2700, method: 'เงินสด' },
      { id: 'DEMO-REC-202608-001', billId: 'DEMO-BILL-202608-2601', date: '2026-08-25', amount: 2753, method: 'เงินสด' }
    ],
    announcements: [
      {
        id: 'water-20261124', category: 'maintenance', categoryLabel: 'ซ่อมบำรุง', icon: '💧',
        title: 'ตัวอย่างประกาศบำรุงรักษาระบบน้ำ', date: '2026-11-18',
        summary: 'จำลองกำหนดการวันที่ 24 พฤศจิกายน เวลา 10:00–12:00 น. เพื่อแสดงรูปแบบประกาศ',
        paragraphs: [
          'ประกาศนี้เป็นข้อมูลสมมุติสำหรับต้นแบบ ไม่ใช่กำหนดการหยุดจ่ายน้ำจริง',
          'ตัวอย่างเนื้อหา: บำรุงรักษาระบบน้ำส่วนกลางวันที่ 24 พฤศจิกายน 2026 เวลา 10:00–12:00 น. และขอให้ผู้พักอาศัยเตรียมน้ำไว้ใช้ระหว่างดำเนินงาน',
          'เมื่อเชื่อมข้อมูลจริง หน้านี้จะแสดงรายละเอียดและช่องทางติดต่อจากสำนักงานนิติบุคคล'
        ]
      },
      {
        id: 'bill-202611', category: 'payment', categoryLabel: 'ค่าใช้จ่าย', icon: '🧾',
        title: 'ตัวอย่างบิลเดือนพฤศจิกายน', date: '2026-11-17',
        summary: 'ทดลองตรวจสอบบิลห้อง 26/01 ยอด 2,770 บาท กำหนดชำระตัวอย่าง 30 พฤศจิกายน',
        paragraphs: [
          'บิลตัวอย่างเดือนพฤศจิกายน 2026: ค่าน้ำ 10 หน่วย × 18 บาท = 180 บาท ค่าไฟฟ้า 70 หน่วย × 7 บาท = 490 บาท และค่าส่วนกลาง 35 ตร.ม. × 60 บาท/ตร.ม./เดือน = 2,100 บาท รวม 2,770 บาท',
          'กำหนดชำระ 30 พฤศจิกายน 2026 เป็นวันที่สมมุติสำหรับทดลองหน้าจอ ต้นแบบนี้ไม่มีการรับชำระเงินจริง',
          'เลือกเมนูบิลเดือนนี้เพื่อดูรายละเอียดมิเตอร์และรูปแบบการชำระเงินสดที่สำนักงาน'
        ]
      },
      {
        id: 'shared-area-20261116', category: 'general', categoryLabel: 'ทั่วไป', icon: '🌿',
        title: 'บริการที่รวมในค่าส่วนกลาง', date: '2026-11-16',
        summary: 'อัตรา 60 บาท/ตร.ม./เดือน รวมฟิตเนส สระว่ายน้ำ ขยะ แม่บ้าน และรักษาความปลอดภัย',
        paragraphs: [
          'ตัวอย่างประกาศนี้อ้างอิงขอบเขตที่ผู้จัดทำกำหนด: ค่าส่วนกลาง 60 บาท/ตร.ม./เดือน รวมฟิตเนส สระว่ายน้ำ ค่าทิ้งขยะ ค่าแม่บ้าน และค่ารักษาความปลอดภัยแล้ว',
          'ห้องขนาด 35 ตร.ม. คิดค่าส่วนกลาง 2,100 บาท/เดือน หรือ 25,200 บาทเมื่อสรุป 12 เดือน โดยไม่บวกบริการทั้งห้ารายการซ้ำ',
          'วันที่ประกาศเป็นข้อมูลตัวอย่าง กติกาและเวลาการใช้บริการต้องยืนยันกับสำนักงานนิติบุคคลก่อนใช้งานจริง'
        ]
      }
    ]
  };
}());
