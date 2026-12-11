import { expect, test } from '@playwright/test';

test('dashboard shows the mock-data notice and status counts', async ({ page }) => {
  await page.goto('owner');
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('Dữ liệu mẫu');
  await expect(page.getByRole('link', { name: /Xem tất cả thiệp mời/ })).toBeVisible();
});

test('creating an invitation from the dashboard opens its detail page', async ({ page }) => {
  await page.goto('owner');
  await page.getByRole('button', { name: 'Tạo thiệp mới' }).click();
  await expect(page).toHaveURL(/\/owner\/invitations\/moi-/);
  await expect(
    page.getByRole('heading', { level: 1, name: /Thiệp mới \d+ \(mẫu\)/ }),
  ).toBeVisible();
  await expect(page.getByText('Bản nháp').first()).toBeVisible();
});

test('status filter and search narrow the invitation list', async ({ page }) => {
  await page.goto('owner/invitations');
  await expect(page.getByText(/Hiển thị \d+ \/ \d+ thiệp/)).toBeVisible();

  await page.getByRole('button', { name: /Đã đóng/ }).click();
  await expect(page).toHaveURL(/status=closed/);
  await expect(page.getByRole('link', { name: 'Buổi chia tay lớp 12A (mẫu)' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Lễ tốt nghiệp (mẫu)' })).toHaveCount(0);

  await page.getByRole('button', { name: /Tất cả/ }).click();
  await page.getByRole('searchbox', { name: 'Tìm theo tên thiệp' }).fill('thac si');
  await expect(page.getByRole('link', { name: 'Lễ tốt nghiệp Thạc sĩ (mẫu)' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Buổi chia tay lớp 12A (mẫu)' })).toHaveCount(0);
});

test('an empty result offers a way to clear the filter', async ({ page }) => {
  await page.goto('owner/invitations?q=khong-co-thiep-nay');
  await expect(page.getByText('Không có thiệp nào khớp')).toBeVisible();
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click();
  await expect(page.getByRole('link', { name: 'Lễ tốt nghiệp (mẫu)' })).toBeVisible();
});

test('invitation detail links to the guest preview and shows tabs', async ({ page }) => {
  await page.goto('owner/invitations/demo');
  await expect(page.getByRole('tab', { name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Nội dung' })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Khách mời' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Xem trước ở góc nhìn khách mời' })).toHaveAttribute(
    'href',
    /\/i\/demo$/,
  );
});

test.describe('desktop layout', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('owner pages have no horizontal overflow on desktop', async ({ page }) => {
    for (const path of ['owner', 'owner/invitations', 'owner/invitations/demo']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});
