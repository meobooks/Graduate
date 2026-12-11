import { expect, test, type Page } from '@playwright/test';

const noOverflow = async (page: Page, label: string) => {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow, label).toBeLessThanOrEqual(0);
};

test('published invitation shows the countdown and login link', async ({ page }) => {
  await page.goto('i/demo');
  await expect(page.getByRole('heading', { level: 1, name: 'Lễ tốt nghiệp (mẫu)' })).toBeVisible();
  await expect(page.getByRole('timer')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Đăng nhập khách mời' })).toBeVisible();
});

test('draft invitation shows no event content to the Guest', async ({ page }) => {
  await page.goto('i/mau-kinh-te');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Thiệp mời chưa sẵn sàng' }),
  ).toBeVisible();
  await expect(page.getByText('Tốt nghiệp Đại học Kinh tế (mẫu)')).toHaveCount(0);
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đăng nhập khách mời' })).toHaveCount(0);
});

test('keepsake invitation keeps the title but disables the countdown', async ({ page }) => {
  await page.goto('i/mau-khoa-2026');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lễ tốt nghiệp Khóa 2026 (mẫu)' }),
  ).toBeVisible();
  await expect(page.getByRole('note')).toContainText('lưu niệm');
  await expect(page.getByRole('timer')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Đăng nhập khách mời' })).toBeVisible();
});

test('closed invitation shows a closed notice and hides the title', async ({ page }) => {
  await page.goto('i/mau-chia-tay');
  await expect(page.getByRole('heading', { level: 1, name: 'Thiệp mời đã đóng' })).toBeVisible();
  await expect(page.getByText('Buổi chia tay lớp 12A (mẫu)')).toHaveCount(0);
  await expect(page.getByRole('timer')).toHaveCount(0);
});

test('login prototype validates fields and shows a mock result', async ({ page }) => {
  await page.goto('i/demo/login');
  await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập khách mời' })).toBeVisible();

  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByText('Vui lòng nhập tên đăng nhập.')).toBeVisible();
  await expect(page.getByText('Vui lòng nhập mật khẩu.')).toBeVisible();

  await page.getByLabel(/Tên đăng nhập/).fill('khach-mau');
  await page.getByLabel(/Mật khẩu/).fill('mat-khau-mau');
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('status')).toContainText('tương tác mẫu');
  await expect(page.getByLabel(/Mật khẩu/)).toHaveValue('');
});

test('login is replaced by a notice for closed and draft invitations', async ({ page }) => {
  for (const path of ['i/mau-chia-tay/login', 'i/mau-kinh-te/login']) {
    await page.goto(path);
    await expect(page.getByRole('note')).toBeVisible();
    await expect(page.getByLabel(/Mật khẩu/)).toHaveCount(0);
  }
});

test.describe('guest pages on phone and desktop widths', () => {
  for (const path of ['i/demo', 'i/mau-khoa-2026', 'i/mau-chia-tay', 'i/demo/login']) {
    test(`${path} has no horizontal overflow at 390px`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await noOverflow(page, path);
    });

    test(`${path} has no horizontal overflow at 1280px`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await noOverflow(page, path);
    });
  }
});
