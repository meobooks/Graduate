import { expect, test, type Page } from '@playwright/test';

const composer = (page: Page) => page.getByLabel(/Lời chúc của bạn/);

test('published invitation shows approved messages and an empty composer', async ({ page }) => {
  await page.goto('i/demo');
  await expect(page.getByRole('heading', { level: 2, name: 'Lời chúc' })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Lời chúc đã duyệt' }).getByRole('listitem'),
  ).toHaveCount(3);
  await expect(composer(page)).toHaveValue('');
  await expect(page.getByText('0 / 500')).toBeVisible();
});

test('Guest sends a message, it is Pending, then edited and deleted', async ({ page }) => {
  await page.goto('i/demo');
  await composer(page).fill('Chúc bạn thật nhiều niềm vui!');
  await page.getByRole('button', { name: 'Gửi lời chúc' }).click();
  await expect(page.getByText('Đã gửi lời chúc. Lời chúc đang chờ duyệt.')).toBeVisible();

  await composer(page).fill('Chúc bạn thật nhiều niềm vui và may mắn!');
  await page.getByRole('button', { name: 'Lưu chỉnh sửa' }).click();
  await expect(page.getByText('Đã lưu chỉnh sửa.')).toBeVisible();

  await page.getByRole('button', { name: 'Xóa lời chúc' }).click();
  await expect(page.getByText('Đã xóa lời chúc. Bạn có thể gửi lời chúc mới.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi lời chúc' })).toBeVisible();
});

test('a message over 500 characters cannot be saved', async ({ page }) => {
  await page.goto('i/demo');
  await composer(page).fill('a'.repeat(501));
  await expect(page.getByText('Lời chúc tối đa 500 ký tự.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi lời chúc' })).toBeDisabled();
});

test('a failed save shows an error and keeps the text for retry', async ({ page }) => {
  await page.goto('i/demo?mock=guestbook-error');
  await composer(page).fill('Thử lại nhé');
  await page.getByRole('button', { name: 'Gửi lời chúc' }).click();
  await expect(page.getByRole('alert')).toContainText('Chưa lưu được lời chúc');
  await expect(composer(page)).toHaveValue('Thử lại nhé');
});

test('an approved own message cannot be edited or deleted', async ({ page }) => {
  await page.goto('i/demo-guest-own');
  await expect(
    page.getByText('Lời chúc của bạn đã được duyệt nên không thể chỉnh sửa hoặc xóa.'),
  ).toBeVisible();
  await expect(composer(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Xóa lời chúc' })).toHaveCount(0);
});

test('Guestbook is not offered for keepsake, closed or draft invitations', async ({ page }) => {
  for (const path of ['i/demo-keepsake', 'i/demo-closed', 'i/demo-draft']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Lời chúc' })).toHaveCount(0);
    await expect(composer(page)).toHaveCount(0);
  }
});

test.describe('Guestbook layout', () => {
  for (const width of [390, 1280]) {
    test(`Guestbook has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('i/demo');
      await expect(composer(page)).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
