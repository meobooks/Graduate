import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockControls } from '../../features/memories/mockApi.ts';
import { routes } from '../../app/routes.tsx';

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const file = (name: string) => new File(['x'], name, { type: 'image/png' });

describe('Guest Shared Memories page', () => {
  beforeEach(() => {
    mockControls.reset();
    mockControls.setLatency(0);
  });
  afterEach(cleanup);

  it('shows a loading state, then Approved memories without any download control', async () => {
    renderAt('/i/demo/memories');
    expect(await heading('Sổ kỷ niệm')).toBeTruthy();
    expect(screen.getByText('Đang tải…')).toBeTruthy();
    const book = await screen.findByRole('list', { name: 'Kỷ niệm đã duyệt' });
    expect(within(book).getAllByRole('img').length).toBeGreaterThan(0);
    expect(document.querySelector('a[download]')).toBeNull();
    expect(screen.queryByRole('button', { name: /tải/i })).toBeNull();
  });

  it('shows the empty state when nothing is approved', async () => {
    mockControls.setApproved([]);
    renderAt('/i/demo/memories');
    expect(await screen.findByText('Chưa có kỷ niệm nào được duyệt.')).toBeTruthy();
  });

  it('shows an error and recovers on retry', async () => {
    mockControls.failNext('load');
    renderAt('/i/demo/memories');
    fireEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByRole('list', { name: 'Kỷ niệm đã duyệt' })).toBeTruthy();
  });

  it('lists own submissions with confirmed statuses and a withdraw action only for Pending', async () => {
    renderAt('/i/demo/memories');
    const list = await screen.findByRole('list', { name: 'Ảnh bạn đã gửi' });
    expect(within(list).getByText('Chờ duyệt')).toBeTruthy();
    expect(within(list).getByText('Không được duyệt')).toBeTruthy();
    expect(within(list).getAllByRole('button', { name: 'Rút lại' })).toHaveLength(1);

    fireEvent.click(within(list).getByRole('button', { name: 'Rút lại' }));
    await waitFor(() => expect(screen.queryByText('Chờ duyệt')).toBeNull());
  });

  it('needs consent and a file before sending, then reports success', async () => {
    renderAt('/i/demo/memories');
    const send = await screen.findByRole('button', { name: 'Gửi ảnh' });
    expect((send as HTMLButtonElement).disabled).toBe(true);

    const input = screen.getByLabelText('Chọn ảnh kỷ niệm');
    fireEvent.change(input, { target: { files: [file('a.png'), file('b.png')] } });
    expect((send as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));
    expect((send as HTMLButtonElement).disabled).toBe(false);

    // Reorder and remove before sending.
    fireEvent.click(screen.getByRole('button', { name: 'Đưa b.png lên trước' }));
    const picked = screen.getByRole('list', { name: 'Ảnh đã chọn' });
    expect(within(picked).getAllByRole('listitem')[0]?.textContent).toContain('b.png');
    fireEvent.click(screen.getByRole('button', { name: 'Bỏ a.png' }));
    expect(within(picked).getAllByRole('listitem')).toHaveLength(1);

    fireEvent.click(send);
    expect(await screen.findByText(/Đã gửi!/)).toBeTruthy();
    const mine = await screen.findByRole('list', { name: 'Ảnh bạn đã gửi' });
    expect(within(mine).getAllByText('Chờ duyệt')).toHaveLength(2);
  });

  it('keeps the chosen files after a failed send so the Guest can retry', async () => {
    renderAt('/i/demo/memories');
    await screen.findByRole('button', { name: 'Gửi ảnh' });
    fireEvent.change(screen.getByLabelText('Chọn ảnh kỷ niệm'), {
      target: { files: [file('a.png')] },
    });
    fireEvent.click(screen.getByRole('checkbox'));

    mockControls.failNext('submit');
    fireEvent.click(screen.getByRole('button', { name: 'Gửi ảnh' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('list', { name: 'Ảnh đã chọn' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText(/Đã gửi!/)).toBeTruthy();
  });

  it('hides the form when the Owner has turned submissions off', async () => {
    mockControls.setSubmissionOpen(false);
    renderAt('/i/demo/memories');
    expect(await screen.findByText('Chủ thiệp đang tắt việc gửi ảnh.')).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Gửi ảnh kỷ niệm' })).toBeNull();
    expect(screen.getByRole('list', { name: 'Kỷ niệm đã duyệt' })).toBeTruthy();
  });

  it('shows no memories in keepsake', async () => {
    renderAt('/i/demo-keepsake/memories');
    expect(await screen.findByText(/chế độ lưu niệm/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Kỷ niệm đã duyệt' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Gửi ảnh' })).toBeNull();
  });

  it('shows only the closed notice when closed', async () => {
    renderAt('/i/demo-closed/memories');
    expect(await screen.findByText('Thiệp mời này đã đóng.')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Kỷ niệm đã duyệt' })).toBeNull();
  });

  it('links to Shared Memories from a published invitation only', async () => {
    renderAt('/i/demo');
    expect(await screen.findByRole('link', { name: 'Sổ kỷ niệm' })).toBeTruthy();
    cleanup();
    renderAt('/i/demo-keepsake');
    await heading('Thiệp lưu niệm (mẫu)');
    expect(screen.queryByRole('link', { name: 'Sổ kỷ niệm' })).toBeNull();
  });
});
