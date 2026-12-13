import { expect, test, type Page } from '@playwright/test';

const radio = (page: Page, label: string) => page.getByRole('radio', { name: label, exact: true });
const choose = (page: Page, label: string) => radio(page, label).check();

test('published invitation offers the three RSVP options with an empty state', async ({ page }) => {
  await page.goto('i/demo');
  await expect(page.getByRole('heading', { level: 2, name: 'Xác nhận tham dự' })).toBeVisible();
  await expect(page.getByText('Bạn chưa phản hồi.')).toBeVisible();
  for (const label of ['Mình sẽ đến', 'Mình không đến được', 'Mình chưa chắc']) {
    await expect(radio(page, label)).toBeVisible();
  }
});

test('Guest saves "Mình sẽ đến" and then changes it to "Mình không đến được"', async ({ page }) => {
  await page.goto('i/demo');
  await choose(page, 'Mình sẽ đến');
  await page.getByRole('button', { name: 'Gửi phản hồi' }).click();
  await expect(page.getByText('Đã lưu phản hồi: Mình sẽ đến (mẫu)')).toBeVisible();
  await expect(page.getByText('Lựa chọn hiện tại: Mình sẽ đến')).toBeVisible();

  await choose(page, 'Mình không đến được');
  await page.getByRole('button', { name: 'Cập nhật phản hồi' }).click();
  await expect(page.getByText('Lựa chọn hiện tại: Mình không đến được')).toBeVisible();
});

test('"Mình chưa chắc" can be saved', async ({ page }) => {
  await page.goto('i/demo');
  await choose(page, 'Mình chưa chắc');
  await page.getByRole('button', { name: 'Gửi phản hồi' }).click();
  await expect(page.getByText('Lựa chọn hiện tại: Mình chưa chắc')).toBeVisible();
});

test('a failed submission shows an error the Guest can retry', async ({ page }) => {
  await page.goto('i/demo?mock=rsvp-error');
  await choose(page, 'Mình sẽ đến');
  await page.getByRole('button', { name: 'Gửi phản hồi' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa gửi được phản hồi');
  await expect(radio(page, 'Mình sẽ đến')).toBeChecked();
});

test('RSVP is not offered for keepsake, closed or draft invitations', async ({ page }) => {
  for (const path of ['i/demo-keepsake', 'i/demo-closed', 'i/demo-draft']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Xác nhận tham dự' })).toHaveCount(0);
  }
});

test.describe('RSVP layout', () => {
  for (const width of [390, 1280]) {
    test(`RSVP has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('i/demo');
      await expect(radio(page, 'Mình sẽ đến')).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
