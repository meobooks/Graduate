import { expect, test } from '@playwright/test';

const openGuestbookTab = async (page: import('@playwright/test').Page, path: string) => {
  await page.goto(path);
  await page.getByRole('tab', { name: 'Lời chúc' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Quản lý lời chúc' })).toBeVisible();
};

test('Owner sees pending messages with their author and content', async ({ page }) => {
  await openGuestbookTab(page, 'owner/invitations/demo');
  const pending = page.getByRole('list', { name: 'Danh sách lời chúc' }).getByRole('listitem');
  await expect(pending).toHaveCount(2);
  await expect(page.getByText('Khách mời D')).toBeVisible();
  await expect(page.getByText('Mong được gặp bạn trong buổi lễ! (mẫu)')).toBeVisible();
});

test('approving a message in Owner changes what the Guest sees in the same session', async ({
  page,
}) => {
  await openGuestbookTab(page, 'owner/invitations/demo');
  await page.getByRole('button', { name: 'Duyệt lời chúc của Khách mời E' }).click();
  await expect(page.getByText(/Đã duyệt lời chúc của Khách mời E/)).toBeVisible();

  // Client-side navigation keeps the in-memory mock store, so the Guest view reflects the change.
  await page.getByRole('link', { name: 'Xem trước ở góc nhìn khách mời' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Lễ tốt nghiệp (mẫu)' })).toBeVisible();
  await expect(
    page
      .getByRole('list', { name: 'Lời chúc đã duyệt' })
      .getByText('Chúc mừng bạn đã hoàn thành chặng đường này. (mẫu)'),
  ).toBeVisible();
});

test('Owner hides an approved message and the Guest no longer sees it', async ({ page }) => {
  await openGuestbookTab(page, 'owner/invitations/demo');
  await page.getByRole('button', { name: /Đã duyệt/ }).click();
  await page.getByRole('button', { name: 'Ẩn lời chúc của Khách mời A' }).click();
  await expect(page.getByText(/Đã ẩn lời chúc của Khách mời A/)).toBeVisible();

  await page.getByRole('link', { name: 'Xem trước ở góc nhìn khách mời' }).click();
  await expect(page.getByText('Chúc mừng bạn tốt nghiệp! (mẫu)')).toHaveCount(0);
});

test('empty state appears when every pending message has been handled', async ({ page }) => {
  await openGuestbookTab(page, 'owner/invitations/demo');
  await page.getByRole('button', { name: 'Duyệt lời chúc của Khách mời D' }).click();
  await expect(page.getByText(/Đã duyệt lời chúc của Khách mời D/)).toBeVisible();
  await page.getByRole('button', { name: 'Duyệt lời chúc của Khách mời E' }).click();
  await expect(page.getByText('Không có lời chúc nào ở trạng thái này.')).toBeVisible();
});

test('a failed moderation shows an error and leaves the list unchanged', async ({ page }) => {
  await openGuestbookTab(page, 'owner/invitations/demo?mock=moderation-error');
  await page.getByRole('button', { name: 'Duyệt lời chúc của Khách mời D' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa cập nhật được lời chúc');
  await expect(page.getByRole('button', { name: 'Duyệt lời chúc của Khách mời D' })).toBeVisible();
});

test.describe('Owner guestbook layout', () => {
  for (const width of [390, 1280]) {
    test(`Owner guestbook has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await openGuestbookTab(page, 'owner/invitations/demo');
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});

test('Overview count of Lời chúc matches the moderation list', async ({ page }) => {
  await page.goto('owner/invitations/demo');
  const metric = page.locator('li', { hasText: 'Lời chúc' }).filter({ hasText: /\d+/ });
  await expect(metric.locator('span[aria-live="polite"]')).toHaveText('6');
  await page.getByRole('tab', { name: 'Lời chúc' }).click();
  await page
    .getByRole('group', { name: 'Lọc lời chúc theo trạng thái' })
    .getByRole('button', { name: 'Tất cả' })
    .click();
  await expect(
    page.getByRole('list', { name: 'Danh sách lời chúc' }).getByRole('listitem'),
  ).toHaveCount(6);
});
