import { expect, test } from '@playwright/test';

test('Guest opens the Album from the invitation page and moves through media', async ({ page }) => {
  await page.goto('i/demo');
  await page.getByRole('link', { name: 'Mở Album kỷ niệm' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Album kỷ niệm (mẫu)' })).toBeVisible();
  await expect(page.getByText('1 / 7')).toBeVisible();

  await page.getByRole('button', { name: 'Ảnh sau' }).click();
  await expect(page.getByText('2 / 7')).toBeVisible();
  await page.getByRole('button', { name: 'Ảnh trước' }).click();
  await page.getByRole('button', { name: 'Ảnh trước' }).click();
  await expect(page.getByText('7 / 7')).toBeVisible();
});

test('centre media opens fullscreen and Escape closes it', async ({ page }) => {
  await page.goto('i/demo/album');
  await page.getByRole('button', { name: 'Mở toàn màn hình: Cổng trường' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a centre video is muted, plays and shows progress', async ({ page }) => {
  await page.goto('i/demo/album');
  await page.getByRole('button', { name: 'Ảnh sau' }).click();
  await page.getByRole('button', { name: 'Ảnh sau' }).click();
  await expect(page.getByText('Video · tắt tiếng')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tạm dừng' })).toBeVisible();
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await expect(page.getByRole('button', { name: 'Phát' })).toBeVisible();
});

test('auto-advance moves an image after 7 seconds', async ({ page }) => {
  await page.goto('i/demo/album');
  await page.getByRole('switch').click();
  await expect(page.getByText('1 / 7')).toBeVisible();
  await expect(page.getByText('2 / 7')).toBeVisible({ timeout: 9000 });
});

test('progress survives a reload for the same Guest and Invitation', async ({ page }) => {
  await page.goto('i/demo/album');
  await page.getByRole('button', { name: 'Ảnh sau' }).click();
  await page.reload();
  await expect(page.getByText('2 / 7')).toBeVisible();
});

test('the Album is not offered for other invitations or in keepsake', async ({ page }) => {
  await page.goto('i/mau-thac-si/album');
  await expect(page.getByText('Thiệp mời này chưa có Album.')).toBeVisible();

  await page.goto('i/mau-khoa-2026/album');
  await expect(page.getByText('Album chưa hiển thị ở trạng thái lưu niệm.')).toBeVisible();
});

test.describe('Album layout', () => {
  for (const width of [390, 1280]) {
    test(`Album has no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('i/demo/album');
      await expect(page.getByRole('region', { name: 'Album kỷ niệm', exact: true })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
    });
  }
});
