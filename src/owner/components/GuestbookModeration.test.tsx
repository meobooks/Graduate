import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GuestbookModeration } from './GuestbookModeration.tsx';

const renderModeration = (invitationId: string, simulateError = false) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <GuestbookModeration invitationId={invitationId} simulateError={simulateError} />
    </QueryClientProvider>,
  );
};

describe('GuestbookModeration', () => {
  afterEach(cleanup);

  it('shows a loading state first', () => {
    renderModeration('owner-ui-loading');
    expect(screen.getByRole('status').textContent).toContain('Đang tải');
  });

  it('shows an empty state when an invitation has no messages', async () => {
    renderModeration('owner-ui-empty');
    expect(await screen.findByText('Chưa có lời chúc nào.')).toBeTruthy();
  });

  it('lists pending messages by default, with approve and no hide action', async () => {
    renderModeration('demo');
    const items = within(
      await screen.findByRole('list', { name: 'Danh sách lời chúc' }),
    ).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(screen.queryByText('Khách mời F')).toBeNull();
    expect(screen.getByRole('button', { name: 'Duyệt lời chúc của Khách mời D' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ẩn lời chúc/ })).toBeNull();
  });

  it('approving a pending message moves it to the approved filter with a success notice', async () => {
    renderModeration('demo');
    await screen.findByRole('button', { name: 'Duyệt lời chúc của Khách mời E' });
    fireEvent.click(screen.getByRole('button', { name: 'Duyệt lời chúc của Khách mời E' }));
    expect(await screen.findByText(/Đã duyệt lời chúc của Khách mời E/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Đã duyệt/ }));
    expect(await screen.findByRole('button', { name: 'Ẩn lời chúc của Khách mời E' })).toBeTruthy();
  });

  it('hiding an approved message shows the restore note as an open question', async () => {
    renderModeration('demo-guest-own');
    fireEvent.click(await screen.findByRole('button', { name: /Tất cả/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ẩn lời chúc của Khách mời A' }));
    expect(await screen.findByText(/Đã ẩn lời chúc của Khách mời A/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Đang ẩn/ }));
    expect(
      await screen.findByText(/Khôi phục lời chúc đã ẩn: chưa có quy tắc được xác nhận/),
    ).toBeTruthy();
  });

  it('shows an error when moderation fails and changes nothing', async () => {
    renderModeration('demo-guest-own', true);
    fireEvent.click(await screen.findByRole('button', { name: /Tất cả/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ẩn lời chúc của Bạn' }));
    expect(await screen.findByRole('alert')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Đã duyệt/ }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Ẩn lời chúc của Bạn' })).toBeTruthy(),
    );
  });

  it('shows the empty state of a filter with no matching messages', async () => {
    renderModeration('demo-guest-own');
    fireEvent.click(await screen.findByRole('button', { name: /Chờ duyệt/ }));
    expect(await screen.findByText('Không có lời chúc nào ở trạng thái này.')).toBeTruthy();
  });
});
