import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { GuestbookSection } from './GuestbookSection.tsx';
import { GUESTBOOK_MAX_LENGTH } from './schema.ts';

const renderSection = (invitationId: string, simulateError = false) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = (error: boolean) => (
    <QueryClientProvider client={client}>
      <GuestbookSection invitationId={invitationId} simulateError={error} />
    </QueryClientProvider>
  );
  const view = render(ui(simulateError));
  return { ...view, rerenderWith: (error: boolean) => view.rerender(ui(error)) };
};

const body = () => screen.getByLabelText(/Lời chúc của bạn/) as HTMLTextAreaElement;
const submitButton = (name = /Gửi lời chúc|Lưu chỉnh sửa/) => screen.getByRole('button', { name });

describe('GuestbookSection', () => {
  afterEach(cleanup);

  it('shows an empty state when no message is approved yet', async () => {
    renderSection('gb-ui-empty');
    expect(await screen.findByText('Chưa có lời chúc nào được duyệt.')).toBeTruthy();
  });

  it('shows the counter and blocks saving an empty message', async () => {
    renderSection('gb-ui-counter');
    await screen.findByLabelText(/Lời chúc của bạn/);
    expect(screen.getByText(`0 / ${GUESTBOOK_MAX_LENGTH}`)).toBeTruthy();
    expect(submitButton().hasAttribute('disabled')).toBe(true);
  });

  it('blocks saving and shows an error when the text exceeds 500 characters', async () => {
    renderSection('gb-ui-long');
    await screen.findByLabelText(/Lời chúc của bạn/);
    fireEvent.change(body(), { target: { value: 'a'.repeat(GUESTBOOK_MAX_LENGTH + 1) } });
    expect(screen.getByText(`${GUESTBOOK_MAX_LENGTH + 1} / ${GUESTBOOK_MAX_LENGTH}`)).toBeTruthy();
    expect(screen.getByText(`Lời chúc tối đa ${GUESTBOOK_MAX_LENGTH} ký tự.`)).toBeTruthy();
    expect(submitButton().hasAttribute('disabled')).toBe(true);
  });

  it('sends a message and shows it as Pending with edit and delete actions', async () => {
    renderSection('gb-ui-send');
    await screen.findByLabelText(/Lời chúc của bạn/);
    fireEvent.change(body(), { target: { value: 'Chúc mừng bạn!' } });
    fireEvent.click(submitButton(/Gửi lời chúc/));

    expect(await screen.findByText('Đã gửi lời chúc. Lời chúc đang chờ duyệt.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Lưu chỉnh sửa' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Xóa lời chúc' })).toBeTruthy();
  });

  it('a Pending message can be edited, then deleted, and a new one can be written', async () => {
    renderSection('gb-ui-edit');
    await screen.findByLabelText(/Lời chúc của bạn/);
    fireEvent.change(body(), { target: { value: 'Bản đầu' } });
    fireEvent.click(submitButton(/Gửi lời chúc/));
    await screen.findByRole('button', { name: 'Xóa lời chúc' });

    fireEvent.change(body(), { target: { value: 'Bản sửa' } });
    fireEvent.click(submitButton(/Lưu chỉnh sửa/));
    expect(await screen.findByText('Đã lưu chỉnh sửa.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Xóa lời chúc' }));
    expect(await screen.findByText('Đã xóa lời chúc. Bạn có thể gửi lời chúc mới.')).toBeTruthy();
    expect(body().value).toBe('');
    expect(screen.getByRole('button', { name: 'Gửi lời chúc' })).toBeTruthy();
  });

  it('shows a loading state while the message is being saved', async () => {
    renderSection('gb-ui-loading');
    await screen.findByLabelText(/Lời chúc của bạn/);
    fireEvent.change(body(), { target: { value: 'Đang gửi' } });
    fireEvent.click(submitButton(/Gửi lời chúc/));
    expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeTruthy();
    expect(body().disabled).toBe(true);
  });

  it('shows an error on failure, keeps the text, and succeeds on retry', async () => {
    const { rerenderWith } = renderSection('gb-ui-error', true);
    await screen.findByLabelText(/Lời chúc của bạn/);
    fireEvent.change(body(), { target: { value: 'Thử lại sau' } });
    fireEvent.click(submitButton(/Gửi lời chúc/));

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(body().value).toBe('Thử lại sau');

    rerenderWith(false);
    fireEvent.click(submitButton(/Gửi lời chúc/));
    await waitFor(() =>
      expect(screen.getByText('Đã gửi lời chúc. Lời chúc đang chờ duyệt.')).toBeTruthy(),
    );
  });

  it('an approved own message is locked: no edit, delete or new message', async () => {
    renderSection('demo-guest-own');
    expect(
      await screen.findByText('Lời chúc của bạn đã được duyệt nên không thể chỉnh sửa hoặc xóa.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText(/Lời chúc của bạn/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Xóa lời chúc' })).toBeNull();
  });
});
