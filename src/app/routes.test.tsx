import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from './routes.tsx';

function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('routes', () => {
  afterEach(cleanup);

  it.each([
    ['/', 'GRADUATE'],
    ['/owner', 'Tổng quan'],
    ['/owner/invitations', 'Thiệp mời'],
    ['/owner/invitations/demo', 'Lễ tốt nghiệp (mẫu)'],
    ['/owner/invitations/missing', 'Không tìm thấy thiệp mời'],
    ['/i/demo', 'Lễ tốt nghiệp (mẫu)'],
    ['/i/demo/login', 'Đăng nhập khách mời'],
    ['/i/missing', 'Không tìm thấy thiệp mời'],
    ['/nowhere', 'Không tìm thấy trang'],
  ])('%s shows "%s"', async (path, heading) => {
    renderPath(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeTruthy();
  });

  it('shows a recoverable error screen when a page fails to load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failing = { path: '/broken', lazy: () => Promise.reject(new Error('chunk missing')) };
    const router = createMemoryRouter([{ ...routes[0], children: [failing] } as RouteObject], {
      initialEntries: ['/broken'],
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Đã xảy ra lỗi' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Tải lại trang' })).toBeTruthy();
  });
});
