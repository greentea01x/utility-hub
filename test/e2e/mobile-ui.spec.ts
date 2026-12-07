import { expect, test, type Locator, type Page } from '@playwright/test';

const adminUsername = process.env.E2E_ADMIN_USERNAME ?? 'admin';
const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? process.env.SEED_ADMIN_PASSWORD;
const phoneWidths = [320, 390];
const adminPages = [
  ['/dashboard?period=2026-09', 'ภาพรวม'],
  ['/readings?period=2099-11&q=205', 'จดมิเตอร์'],
  ['/bills?period=2026-09', 'บิลประจำเดือน'],
  ['/payments', 'รับชำระเงิน'],
  ['/payments/history?period=2026-09', 'รับชำระเงิน'],
  ['/rooms', 'ห้องพัก'],
  ['/rooms?page=2', 'ห้องพัก'],
  ['/tenants', 'ผู้เช่า'],
  ['/announcements', 'ประกาศ'],
  ['/reports', 'รายงาน'],
  ['/reports/arrears?period=2026-09', 'รายงานลูกหนี้ค้างชำระ'],
  ['/settings', 'ตั้งค่า'],
  ['/users', 'ผู้ใช้งานระบบ'],
] as const;

// Touch interactions run in the existing Chrome project. A second project would rerun
// the mutation scenarios against the same isolated fixture and collide with their bills.
test.use({ hasTouch: true });

async function signIn(page: Page, username: string, password: string, destination: RegExp) {
  await page.goto('/login');
  await page.getByLabel('ชื่อผู้ใช้', { exact: true }).fill(username);
  await page.getByLabel('รหัสผ่าน', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).tap();
  await expect(page).toHaveURL(destination);
}

async function expectPhoneLayout(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const selectors = [
      'main .kpi-value',
      'main .bill-reconciliation dd',
      'main tbody td',
      'main input:not([type="hidden"])',
      'main textarea',
      'main button',
      'main .button',
      '.topbar',
      '.mobile-bottom-nav',
    ];
    const outside = [...document.querySelectorAll<HTMLElement>(selectors.join(','))]
      .filter((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && (rect.left < -1 || rect.right > viewport + 1);
      })
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        text: element.textContent?.trim().slice(0, 70),
      }));
    const scrollingTables = [...document.querySelectorAll<HTMLElement>('.table-wrap')]
      .filter((element) => element.clientWidth > 0 && element.scrollWidth > element.clientWidth + 1)
      .map((element) => ({ className: element.className, width: element.scrollWidth }));
    return {
      document: document.documentElement.scrollWidth - viewport,
      outside,
      scrollingTables,
    };
  });
  expect(overflow.document, `Page overflow at ${page.url()}`).toBeLessThanOrEqual(1);
  expect(overflow.outside, `Controls or values outside the phone at ${page.url()}`).toEqual([]);
  expect(overflow.scrollingTables, `Tables require sideways scrolling at ${page.url()}`).toEqual(
    [],
  );
}

async function expectTouchTarget(locator: Locator) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.width).toBeGreaterThanOrEqual(44);
  expect(bounds!.height).toBeGreaterThanOrEqual(44);
}

for (const width of phoneWidths) {
  test.describe(`mobile interface at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
    });

    test('login keeps password controls and errors usable before entering the app', async ({
      page,
    }) => {
      await page.goto('/login');
      const username = page.getByLabel('ชื่อผู้ใช้', { exact: true });
      const password = page.getByLabel('รหัสผ่าน', { exact: true });
      await expect(page.getByRole('heading', { name: 'เข้าสู่ระบบ', exact: true })).toBeVisible();
      await password.fill('sample-password');
      const reveal = page.getByRole('button', { name: 'แสดงรหัสผ่าน', exact: true });
      await expectTouchTarget(reveal);
      await reveal.tap();
      await expect(password).toHaveAttribute('type', 'text');
      await expect(page.getByRole('button', { name: 'ซ่อนรหัสผ่าน', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      await page.getByRole('button', { name: 'ซ่อนรหัสผ่าน', exact: true }).tap();
      await expect(password).toHaveAttribute('type', 'password');
      await expect(password).toHaveValue('sample-password');
      for (const input of [username, password]) {
        expect(
          await input.evaluate((element) => parseFloat(getComputedStyle(element).fontSize)),
        ).toBeGreaterThanOrEqual(16);
      }
      // Native required-field validation exercises the form without posting invalid credentials.
      await username.fill('');
      await page.getByRole('button', { name: 'เข้าสู่ระบบ', exact: true }).tap();
      await expect(page).toHaveURL(/\/login$/);
      expect(
        await username.evaluate((input: HTMLInputElement) => input.validity.valueMissing),
      ).toBe(true);
      await expectPhoneLayout(page);
    });

    test('admin can use the touch drawer, visit every page and retain desktop amounts', async ({
      page,
    }) => {
      test.skip(!adminPassword, 'Requires the configured admin test account');
      test.setTimeout(120_000);
      await signIn(page, adminUsername, adminPassword!, /\/dashboard$/);
      const opener = page.getByRole('button', { name: 'เปิดเมนู', exact: true });
      await expectTouchTarget(opener);
      await opener.tap();
      const sidebar = page.locator('#app-sidebar');
      await expect(sidebar).toHaveAttribute('role', 'dialog');
      await expect(sidebar).toHaveAttribute('aria-modal', 'true');
      await expect(page.locator('.workspace')).toHaveAttribute('inert', '');
      const navigation = page.getByRole('navigation', { name: 'เมนูหลัก', exact: true });
      await expect(navigation.getByRole('link')).toHaveCount(10);
      await sidebar.getByRole('button', { name: 'ปิดเมนู', exact: true }).tap();
      await expect(opener).toHaveAttribute('aria-expanded', 'false');
      await expect(opener).toBeFocused();
      await expect(sidebar).toHaveAttribute('inert', '');

      const allMenus = page.getByRole('button', { name: 'เปิดเมนูทั้งหมด', exact: true });
      await expectTouchTarget(allMenus);
      await allMenus.tap();
      await navigation.getByRole('link', { name: 'ผู้ใช้งานระบบ', exact: true }).tap();
      await expect(page).toHaveURL(/\/users$/);
      await expect(page.locator('#app-sidebar')).toHaveAttribute('inert', '');

      for (const [path, heading] of adminPages) {
        await test.step(path, async () => {
          await page.setViewportSize({ width: 1440, height: 1000 });
          const response = await page.goto(path);
          expect(response?.status()).toBe(200);
          await expect(
            page.getByRole('heading', { name: heading, exact: true }).first(),
          ).toBeVisible();
          const values = page.locator('tbody, .kpi-value, .bill-reconciliation dd');
          const desktopValues = await values.allTextContents();
          await page.setViewportSize({ width, height: 844 });
          await expectPhoneLayout(page);
          expect(await values.allTextContents(), `${path} must retain desktop data`).toEqual(
            desktopValues,
          );
          for (const value of await page
            .locator('.kpi-value, .bill-reconciliation dd, td.num')
            .all()) {
            await expect(value).toBeVisible();
          }
          for (const action of await page.locator('main tbody button, main tbody a.button').all()) {
            await expect(action).toBeVisible();
            await expectTouchTarget(action);
          }
        });
      }

      await page.goto('/dashboard?period=2026-09');
      const amounts = await page.locator('.bill-reconciliation dd').allTextContents();
      const cents = amounts.map((amount) =>
        Math.round(Number(amount.replace(/[^\d.-]/g, '')) * 100),
      );
      expect(cents).toHaveLength(3);
      expect(cents[0] - cents[1]).toBe(cents[2]);
      await page.getByRole('button', { name: 'เปิดเมนูทั้งหมด', exact: true }).tap();
      await page.getByRole('button', { name: 'ออกจากระบบ', exact: true }).tap();
      await expect(page).toHaveURL(/\/login$/);
    });

    test('meter entry shows technician validation and live units without saving', async ({
      page,
    }) => {
      test.skip(!adminPassword, 'Requires the configured admin test account');
      await signIn(page, adminUsername, adminPassword!, /\/dashboard$/);
      await page.goto('/readings?period=2099-11&q=205');
      const row = page.locator('tr[data-room="205"]');
      const water = row.getByLabel('น้ำ ห้อง 205', { exact: true });
      const electric = row.getByLabel('ไฟฟ้า ห้อง 205', { exact: true });
      const technician = row.getByLabel('ชื่อช่างผู้จดมิเตอร์ ห้อง 205', { exact: true });
      const save = row.getByRole('button', { name: 'บันทึก', exact: true });
      const previousWater = Number(await water.getAttribute('data-previous'));
      const previousElectric = Number(await electric.getAttribute('data-previous'));
      const submitted: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && /\/readings\//.test(request.url()))
          submitted.push(request.url());
      });
      await water.fill(String(previousWater + 10));
      await electric.fill(String(previousElectric + 70));
      await expect(row.locator(`[data-units-for="${await water.getAttribute('id')}"]`)).toHaveText(
        '10 หน่วย',
      );
      await expect(
        row.locator(`[data-units-for="${await electric.getAttribute('id')}"]`),
      ).toHaveText('70 หน่วย');
      await expect(save).toBeDisabled();
      await technician.fill('วิชัย ช่างประจำอาคาร');
      await expect(save).toBeEnabled();
      await expectTouchTarget(save);
      await water.fill(String(previousWater - 1));
      await expect(water).toHaveAttribute('aria-invalid', 'true');
      await expect(row.locator('.water-current .field-error')).toBeVisible();
      await expect(save).toBeDisabled();
      await water.fill(String(previousWater + 10));
      await technician.fill(' ');
      await technician.blur();
      await expect(technician).toHaveAttribute('aria-invalid', 'true');
      await expect(save).toBeDisabled();
      await expectPhoneLayout(page);
      await page.getByRole('textbox', { name: 'ค้นหาห้อง', exact: true }).fill('000');
      await page.getByRole('button', { name: 'ค้นหา', exact: true }).tap();
      await expect(page.getByText('ไม่พบห้องตามเงื่อนไขที่เลือก', { exact: true })).toBeVisible();
      await expectPhoneLayout(page);
      expect(submitted, 'This mobile scenario must never save meter data').toEqual([]);
    });

    test('staff can reach all allowed phone pages while finance remains restricted', async ({
      page,
    }) => {
      test.skip(!process.env.E2E_STAFF_PASSWORD, 'Requires a dedicated staff test account');
      await signIn(
        page,
        process.env.E2E_STAFF_USERNAME ?? 'staff',
        process.env.E2E_STAFF_PASSWORD!,
        /\/readings$/,
      );
      await page.getByRole('button', { name: 'เปิดเมนูทั้งหมด', exact: true }).tap();
      const navigation = page.getByRole('navigation', { name: 'เมนูหลัก', exact: true });
      await expect(navigation.getByRole('link')).toHaveCount(3);
      expect(
        (await navigation.getByRole('link').allTextContents()).map((label) => label.trim()),
      ).toEqual(['ภาพรวม', 'จดมิเตอร์', 'ห้องพัก']);
      await navigation.getByRole('link', { name: 'ห้องพัก', exact: true }).tap();
      await expect(page).toHaveURL(/\/rooms$/);
      await expectPhoneLayout(page);
      await page.goto('/readings?period=2099-11&q=205');
      await expect(page.getByLabel('ชื่อช่างผู้จดมิเตอร์ ห้อง 205', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: /ไปหน้าบิลประจำเดือน/ })).toHaveCount(0);
      await expectPhoneLayout(page);
      await page.goto('/dashboard?period=2099-11');
      await expect(page.locator('.kpi')).toHaveCount(4);
      await expect(
        page.locator('a[href="/bills"], a[href^="/reports"], a[href="/users"]'),
      ).toHaveCount(0);
      await expectPhoneLayout(page);
      const response = await page.goto('/bills');
      expect(response?.status()).toBe(403);
      await expect(
        page.getByRole('heading', { name: 'ไม่มีสิทธิ์เข้าถึง', exact: true }),
      ).toBeVisible();
      await expectPhoneLayout(page);
      await page.getByRole('link', { name: 'กลับหน้าภาพรวม', exact: true }).tap();
      await expect(page).toHaveURL(/\/dashboard$/);
    });
  });
}
