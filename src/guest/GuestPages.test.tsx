import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../app/routes.tsx';

function renderPath(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('Guest invitation page by status', () => {
  afterEach(cleanup);

  it('published shows the title, the countdown and the login link', async () => {
    renderPath('/i/demo');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lễ tốt nghiệp (mẫu)' }),
    ).toBeTruthy();
    expect(screen.getByRole('timer')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Đăng nhập khách mời' })).toBeTruthy();
  });

  it('draft hides the title, countdown and login link', async () => {
    renderPath('/i/mau-kinh-te');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Thiệp mời chưa sẵn sàng' }),
    ).toBeTruthy();
    expect(screen.queryByText('Tốt nghiệp Đại học Kinh tế (mẫu)')).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Đăng nhập khách mời' })).toBeNull();
  });

  it('keepsake shows the title and notice, without countdown', async () => {
    renderPath('/i/mau-khoa-2026');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lễ tốt nghiệp Khóa 2026 (mẫu)' }),
    ).toBeTruthy();
    expect(screen.getByRole('note').textContent).toContain('lưu niệm');
    expect(screen.queryByRole('timer')).toBeNull();
  });

  it('closed shows a closed notice and never the event title', async () => {
    renderPath('/i/mau-chia-tay');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Thiệp mời đã đóng' }),
    ).toBeTruthy();
    expect(screen.queryByText('Buổi chia tay lớp 12A (mẫu)')).toBeNull();
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Đăng nhập khách mời' })).toBeNull();
  });
});

describe('Guest login prototype', () => {
  afterEach(cleanup);

  it('asks for both fields before doing anything', async () => {
    renderPath('/i/demo/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Đăng nhập' }));
    expect(screen.getByText('Vui lòng nhập tên đăng nhập.')).toBeTruthy();
    expect(screen.getByText('Vui lòng nhập mật khẩu.')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows the mock message and clears the password after a valid submit', async () => {
    renderPath('/i/demo/login');
    const name = await screen.findByLabelText(/Tên đăng nhập/);
    const password = screen.getByLabelText(/Mật khẩu/) as HTMLInputElement;
    fireEvent.change(name, { target: { value: 'khach-mau' } });
    fireEvent.change(password, { target: { value: 'mat-khau-mau' } });
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));

    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('tương tác mẫu'));
    expect(password.value).toBe('');
  });

  it('shows a notice instead of the form for a closed invitation', async () => {
    renderPath('/i/mau-chia-tay/login');
    expect(await screen.findByRole('note')).toBeTruthy();
    expect(screen.queryByLabelText(/Mật khẩu/)).toBeNull();
  });

  it('does not offer the form for a draft invitation', async () => {
    renderPath('/i/mau-kinh-te/login');
    expect(await screen.findByRole('note')).toBeTruthy();
    expect(screen.queryByLabelText(/Mật khẩu/)).toBeNull();
  });
});
