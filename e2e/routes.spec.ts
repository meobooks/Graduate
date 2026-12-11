import { expect, test } from '@playwright/test';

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

    // A direct visit exercises the GitHub Pages 404.html fallback for deep links.
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);

    await page.screenshot({ path: `screenshots/${route.name}.png`, fullPage: true });
  });
}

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
