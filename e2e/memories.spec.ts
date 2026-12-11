import { expect, test, type Page } from '@playwright/test';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==',
  'base64',
);
const image = (name: string) => ({ name, mimeType: 'image/png', buffer: png });
const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

for (const viewport of [
  { name: '390px', width: 390, height: 844 },
  { name: '1280px', width: 1280, height: 800 },
]) {
  test.describe(`at ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test('Guest views memories, sends photos and withdraws one', async ({ page }) => {
      await page.goto('i/demo');
      await page.getByRole('link', { name: 'Sổ kỷ niệm' }).click();
      await expect(page.getByRole('heading', { level: 1, name: 'Sổ kỷ niệm' })).toBeVisible();
      const book = page.getByRole('list', { name: 'Kỷ niệm đã duyệt' });
      await expect(book).toBeVisible();
      await expect(page.locator('a[download]')).toHaveCount(0);

      await page.getByLabel('Chọn ảnh kỷ niệm').setInputFiles([image('a.png'), image('b.png')]);
      await page.getByRole('button', { name: 'Đưa b.png lên trước' }).click();
      await page.getByRole('checkbox').check();
      await page.getByRole('button', { name: 'Gửi ảnh' }).click();
      await expect(page.getByText(/Đã gửi!/)).toBeVisible();

      const mine = page.getByRole('list', { name: 'Ảnh bạn đã gửi' });
      await expect(mine.getByText('Chờ duyệt')).toHaveCount(2);
      await mine.getByRole('button', { name: 'Rút lại' }).first().click();
      await expect(mine.getByText('Chờ duyệt')).toHaveCount(1);

      expect(await noOverflow(page)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `screenshots/memories-${viewport.name}.png`, fullPage: true });
    });
  });
}

test('load error offers a retry', async ({ page }) => {
  await page.goto('i/demo/memories?mock=load-error-once');
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByRole('list', { name: 'Kỷ niệm đã duyệt' })).toBeVisible();
});

test('failed send keeps the photos and can be retried', async ({ page }) => {
  await page.goto('i/demo/memories?mock=submit-error-once');
  await page.getByLabel('Chọn ảnh kỷ niệm').setInputFiles([image('a.png')]);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Gửi ảnh' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByText(/Đã gửi!/)).toBeVisible();
});

test('empty state', async ({ page }) => {
  await page.goto('i/demo/memories?mock=empty');
  await expect(page.getByText('Chưa có kỷ niệm nào được duyệt.')).toBeVisible();
});

test('submissions switched off', async ({ page }) => {
  await page.goto('i/demo/memories?mock=submissions-off');
  await expect(page.getByText('Chủ thiệp đang tắt việc gửi ảnh.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Gửi ảnh' })).toHaveCount(0);
});

test('keepsake and closed show no memories', async ({ page }) => {
  await page.goto('i/demo-keepsake/memories');
  await expect(page.getByText(/chế độ lưu niệm/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Kỷ niệm đã duyệt' })).toHaveCount(0);
  await page.goto('i/demo-closed/memories');
  await expect(page.getByText('Thiệp mời này đã đóng.')).toBeVisible();
});
