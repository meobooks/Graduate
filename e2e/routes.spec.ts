import { expect, test, type Page } from '@playwright/test';

const base = process.env.VITE_BASE_PATH ?? '/';

// The guest invitation starts with an "open the card" cover; open it once per browser session.
async function openGate(page: Page) {
  const open = page.getByRole('button', { name: 'Mở thiệp' });
  // The button pulses continuously, so Playwright never sees it as stable; force the click.
  if (await open.isVisible()) await open.click({ force: true });
}

const routes = [
  { name: 'home', path: '', heading: 'GRADUATE' },
  { name: 'owner-dashboard', path: 'owner', heading: 'Tổng quan' },
  { name: 'owner-invitations', path: 'owner/invitations', heading: 'Thiệp mời' },
  { name: 'owner-invitation', path: 'owner/invitations/demo', heading: 'Lễ tốt nghiệp (mẫu)' },
  { name: 'guest-invitation', path: 'i/demo', heading: 'Lễ tốt nghiệp (mẫu)' },
  { name: 'guest-login', path: 'i/demo/login', heading: 'Đăng nhập khách mời' },
];

for (const route of routes) {
  test(`${route.name} renders on a phone-width screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    // Every same-origin file must come from under the base path and load successfully.
    const badAssets: string[] = [];
    page.on('response', (response) => {
      const url = new URL(response.url());
      if (url.hostname !== 'localhost' || response.request().resourceType() === 'document') return;
      if (!url.pathname.startsWith(base) || response.status() >= 400) {
        badAssets.push(`${response.status()} ${url.pathname}`);
      }
    });

    // Direct visits to nested routes go through 404.html, which Pages serves with status 404.
    const response = await page.goto(route.path);
    expect(response?.status()).toBe(route.path === '' ? 200 : 404);
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    expect(badAssets).toEqual([]);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();

    await page.screenshot({ path: `screenshots/${route.name}.png`, fullPage: true });
  });
}

test('in-app navigation stays under the base path', async ({ page }) => {
  const heading = (name: string) => expect(page.getByRole('heading', { level: 1, name }));
  const atPath = (rest: string) =>
    expect(page).toHaveURL((url) => url.pathname === `${base}${rest}`, { timeout: 10_000 });

  await page.goto('');
  await page.getByRole('link', { name: 'Thiệp mời dành cho khách' }).click();
  await heading('Lễ tốt nghiệp (mẫu)').toBeVisible();
  await atPath('i/demo');
  await openGate(page);

  await page.getByRole('link', { name: 'Đăng nhập khách mời' }).click();
  await heading('Đăng nhập khách mời').toBeVisible();
  await atPath('i/demo/login');

  await page.getByRole('link', { name: 'Quay lại thiệp mời' }).click();
  await heading('Lễ tốt nghiệp (mẫu)').toBeVisible();
  await atPath('i/demo');

  await page.goto('owner');
  await page.getByRole('link', { name: 'Quản lý thiệp mời' }).click();
  await heading('Thiệp mời').toBeVisible();
  await page.getByRole('link', { name: /Lễ tốt nghiệp/ }).click();
  await atPath('owner/invitations/demo');
  await page.getByRole('tab', { name: 'Khách mời' }).click();
  await expect(page.getByRole('tabpanel')).toContainText('Quản lý khách mời');
});

test('project root without a trailing slash reaches the home page', async ({ page }) => {
  test.skip(base === '/', 'only applies to a project site');
  await page.goto(`http://localhost:4173${base.slice(0, -1)}`);
  await expect(page.getByRole('heading', { level: 1, name: 'GRADUATE' })).toBeVisible();
});

test('unknown path shows the not-found page', async ({ page }) => {
  await page.goto('khong-ton-tai');
  await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeVisible();
});

test('countdown ticks on the guest page', async ({ page }) => {
  await page.goto('i/demo');
  const timer = page.getByRole('timer');
  await expect(timer).toBeVisible();
  const first = await timer.textContent();
  await expect.poll(() => timer.textContent(), { timeout: 5000 }).not.toBe(first);
});
