# Condo one

ระบบเว็บสำหรับจัดการค่าน้ำ ค่าไฟฟ้า และค่าส่วนกลางของอพาร์ตเมนต์ ตั้งแต่จดมิเตอร์ คำนวณบิล รับชำระเงินสด ไปจนถึงออกใบเสร็จ

ใช้ชื่อ **Condo one** ตามตัวสะกดนี้ตลอดเว็บไซต์และการนำเสนอ รวมถึงชื่อคอนโดตัวอย่าง หน้าจอ Excel ใบจดมิเตอร์ ใบแจ้งค่าน้ำ–ค่าไฟ และเอกสารค่าส่วนกลาง ชื่อโฟลเดอร์และแพ็กเกจภายในยังคงเดิม

## ความสามารถหลัก

- ดูข้อมูลห้องพักและผู้พักอาศัย
- บันทึกเลขมิเตอร์น้ำและไฟฟ้า พร้อมชื่อช่างผู้จดมิเตอร์
- คำนวณค่าสาธารณูปโภคและค่าส่วนกลางตามพื้นที่ห้อง
- สร้างและอนุมัติบิลรายเดือน บันทึกการรับเงินสด และออกใบเสร็จ
- ดูข้อมูลสรุป กราฟการใช้น้ำและไฟฟ้า และรายงานลูกหนี้ค้างชำระ
- บันทึกประกาศและแยกสิทธิ์การใช้งานระหว่างผู้ดูแลระบบกับเจ้าหน้าที่

การส่งข้อความผ่าน LINE Official Account ยังอยู่ระหว่างพัฒนา

บริการลูกบ้านผ่าน LINE LIFF อยู่ที่ `/resident/` แยกจากต้นแบบ: ยืนยันบัญชีกับ LINE ฝั่งเซิร์ฟเวอร์แล้วแสดงเฉพาะห้องและบิลที่ระบุเจ้าของตรงกัน ต้องตั้งค่า OA, LINE Login/LIFF และเว็บ HTTPS ก่อนเปิดใช้งาน ดู [ขั้นตอนเชื่อม LINE](docs/LINE-SETUP.md) และตรวจรายการตั้งค่าด้วย `node --env-file-if-exists=.env scripts/line-setup.js` บิลเก่าที่ไม่มีเจ้าของยังเปิดได้เฉพาะสำนักงานจนกว่าจะตรวจสอบและกำหนดเจ้าของอย่างถูกต้อง

## เทคโนโลยี

Node.js 24, Express 5, EJS, HTML/CSS, JavaScript และ Supabase (PostgreSQL)

## เริ่มใช้งาน

1. ติดตั้ง Node.js 24 และสร้างฐานข้อมูลบน Supabase
2. ติดตั้งแพ็กเกจและเตรียมไฟล์ตั้งค่า

   ```bash
   npm ci
   cp .env.example .env
   ```

3. กำหนดค่าใน `.env`

   - `DATABASE_URL`: ที่อยู่เชื่อมต่อ PostgreSQL จาก Supabase โดยเลือก **Session Pooler** และใช้ `sslmode=require`
   - `SESSION_SECRET`: ค่าสุ่มสำหรับป้องกันเซสชัน
   - `SEED_ADMIN_PASSWORD`: รหัสผ่านเริ่มต้นของผู้ดูแลระบบ

4. สร้างข้อมูลตัวอย่างและเปิดเว็บ

   **คำเตือน:** `db:reset` จะลบตารางเดิมและสร้างข้อมูลตัวอย่างใหม่ ใช้กับฐานข้อมูลสำหรับพัฒนาหรือสาธิตเท่านั้น

   ```bash
   npm run db:reset
   npm run dev
   ```

5. เปิด [http://localhost:3000/login](http://localhost:3000/login) เข้าสู่ระบบด้วยชื่อ `admin` และรหัสผ่านจาก `SEED_ADMIN_PASSWORD`

หากมีฐานข้อมูลเดิมอยู่แล้ว ให้ใช้ `npm run db:upgrade` เพื่อปรับโครงสร้างโดยเก็บข้อมูลเดิมไว้ แทนการรัน `db:reset`

## การทดสอบ

```bash
npm test
npm run test:e2e:isolated
```

การทดสอบที่ใช้ฐานข้อมูลต้องกำหนด `TEST_DATABASE_URL` ใน `.env.test` โดยชุดทดสอบจะใช้สคีมาชั่วคราวเพื่อแยกจากข้อมูลหลัก

ดูรายละเอียดใน [การทดสอบฐานข้อมูล](test/integration/README.md) และ [การทดสอบผ่านเบราว์เซอร์](test/e2e/README.md)

## ต้นแบบสำหรับผู้พักอาศัย

เปิด `/resident-preview/` เพื่อดูต้นแบบเมนูบิล ประวัติชำระเงิน ใบเสร็จ ข้อมูลห้อง ประกาศ และติดต่อสำนักงาน โดยใช้ข้อมูลสมมุติและยังไม่เชื่อมต่อฐานข้อมูลหรือ LINE


## Mobile operator interface — 2026-11-17

All existing operator screens adapt to phone widths with the shared Condo one sage/plum/rose/peach palette.
Login includes a password reveal control; the mobile shell has four bottom items and an accessible
menu drawer with all routes permitted for the signed-in role. Meter cards retain required manual
technician names, recorded names/timestamps and live unit calculations. Financial/master-data tables
become labelled cards, and receipt details remain printable. Dashboard totals use the existing data;
mobile charts can scroll and expose the exact monthly figures in expandable lists. This is a
responsive web interface, not a separate native app; existing unfinished backend features retain
their previous status.

Open `/mobile-preview/` on the running local server to review the app at 320, 390 or 430px and switch
between screens. It uses the real app and account session: saving in the preview saves normally.
The standalone screenshots in `output/mobile-ui-2026-11-17/` instead use an isolated test schema.
Local development/test CSP retains HTTP through same-origin iframe redirects; production keeps
HTTPS upgrading enabled. Other CSP directives, authentication and role restrictions remain active.

The isolated browser suite now contains 16 scenarios, including read-only mobile coverage at
320/390px and the complete room 205 workflow at 390px. Run `npm run test:e2e:isolated` as documented
above. The current run passed all 16 scenarios and verified public data checksums were unchanged.


## Condo one palette and interface — 2026-11-17

The operator app and mobile preview now use the supplied palette: sage `#7E9680`, plum `#79616F`,
rose `#AE6378`, coral `#D87F81`, and peach `#EAB595`. Shared finishing styles live in
`public/css/brand-ui.css`; pastel accents use dark text, and primary buttons use accessible plum.
Original architectural Condo one logo: `public/images/condo-one-logo.svg` with matching favicon.
Photo sources and illustrative use remain documented in `public/images/PHOTO-CREDIT.md`.

Desktop and mobile share the same brand, clear primary/secondary actions, consistent line icons,
readable status labels, and highlighted billing totals. Login retains the supplied building photo;
the logo also appears in navigation and receipts. Authentication, permissions, calculation and
transaction behavior are unchanged.


## ชุดข้อมูลห้อง Condo one

ฐานข้อมูลใช้งานปรับเป็น89ห้อง: `26/01–26/50` ขนาด35ตร.ม., `26/51–26/75` ขนาด50ตร.ม.
และ `26/76–26/89` ขนาด70ตร.ม. ค่าส่วนกลาง60บาท/ตร.ม. และค่าไฟ7บาท/หน่วย
เริ่มงวดพฤศจิกายน2026; ค่าน้ำคง18บาท/หน่วย รหัสห้องและประวัติเดิมยังอยู่ครบ

สคริปต์ตั้งค่าชุดนี้แยกจาก seedเก่าที่ใช้เป็น fixture ทดสอบ:

```bash
node --env-file=.env db/configure-condo-one.js          # ตรวจแผนอย่างเดียว
node --env-file=.env db/configure-condo-one.js --apply  # สำรองและบันทึกแบบ transaction
```

สคริปต์เพิ่ม9ห้องใหม่เป็นห้องว่างในชั้น5ตามโครงสร้างเดิม และเปลี่ยนชื่อเฉพาะป้ายผู้พักอาศัย
สมมุติที่มีเลขห้องเก่า ไม่เปลี่ยนชื่อจริง การเรียกซ้ำไม่เพิ่มข้อมูลซ้ำ ข้อมูลสำรองเก็บใน
`db/backups/` ซึ่งไม่รวมในGit ส่วนตารางจับคู่เลขห้องอยู่ที่
`output/condo-one-data-2026-11-17/room-mapping.csv`
