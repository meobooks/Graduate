import { expect, test } from '@playwright/test';

const openGuests = async (
  page: import('@playwright/test').Page,
  path = 'owner/invitations/demo',
) => {
  await page.goto(path);
  await page.getByRole('tab', { name: 'Khách mời' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Khách mời' })).toBeVisible();
};

test('Owner creates a Guest and sees the new name in the list', async ({ page }) => {
  await openGuests(page);
  await page.getByLabel('Tên khách mời').fill('Khách E2E');
  await page.getByLabel('Mật khẩu').fill('e2e-mat-khau');
  await page.getByRole('button', { name: 'Tạo khách mời' }).click();
  await expect(page.getByRole('status')).toContainText('Đã tạo khách mời Khách E2E');
  await expect(
    page.getByRole('list', { name: 'Danh sách khách mời' }).getByText('Khách E2E'),
  ).toBeVisible();
});

test('the same name with the same password shows a duplicate error', async ({ page }) => {
  await openGuests(page);
  await page.getByLabel('Tên khách mời').fill('Khách mẫu 1');
  await page.getByLabel('Mật khẩu').fill('mau-1');
  await page.getByRole('button', { name: 'Tạo khách mời' }).click();
  await expect(page.getByRole('alert')).toContainText('Đã có khách mời cùng tên và mật khẩu này');
});

test('a failed save shows an error and the form keeps the name', async ({ page }) => {
  await openGuests(page, 'owner/invitations/demo?mock=guest-error');
  await page.getByLabel('Tên khách mời').fill('Khách lỗi');
  await page.getByLabel('Mật khẩu').fill('loi-mat-khau');
  await page.getByRole('button', { name: 'Tạo khách mời' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa tạo được khách mời');
  await expect(page.getByLabel('Tên khách mời')).toHaveValue('Khách lỗi');
});
