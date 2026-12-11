import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RsvpForm } from './RsvpForm.tsx';

const renderForm = (invitationId: string, simulateError = false) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = (error: boolean) => (
    <QueryClientProvider client={client}>
      <RsvpForm invitationId={invitationId} simulateError={error} />
    </QueryClientProvider>
  );
  const view = render(ui(simulateError));
  return { ...view, rerenderWith: (error: boolean) => view.rerender(ui(error)) };
};

const choose = (label: string) => fireEvent.click(screen.getByRole('radio', { name: label }));
const submit = () =>
  fireEvent.click(screen.getByRole('button', { name: /Gửi phản hồi|Cập nhật phản hồi/ }));

describe('RsvpForm', () => {
  afterEach(cleanup);

  it('offers the three options and an empty state before any response', async () => {
    renderForm('form-empty');
    expect(
      await screen.findByText('Bạn chưa phản hồi. Vui lòng chọn một lựa chọn bên dưới.'),
    ).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.getByRole('button', { name: 'Gửi phản hồi' }).hasAttribute('disabled')).toBe(
      true,
    );
  });

  it.each(['Tham dự', 'Không tham dự', 'Chưa chắc chắn'])(
    'saves the "%s" choice and shows it as the current response',
    async (label) => {
      renderForm(`form-${label}`);
      await screen.findByRole('radio', { name: label });
      choose(label);
      submit();
      expect(await screen.findByText(/Đã lưu phản hồi:/)).toBeTruthy();
      expect(screen.getByText(label, { selector: 'strong' })).toBeTruthy();
    },
  );

  it('lets the Guest change the response and then shows the new choice', async () => {
    renderForm('form-change');
    await screen.findByRole('radio', { name: 'Tham dự' });
    choose('Tham dự');
    submit();
    await screen.findByText(/Đã lưu phản hồi:/);

    choose('Không tham dự');
    expect(screen.getByRole('button', { name: 'Cập nhật phản hồi' })).toBeTruthy();
    submit();
    await waitFor(() =>
      expect(screen.getByText('Không tham dự', { selector: 'strong' })).toBeTruthy(),
    );
  });

  it('shows a loading state while the submission is in progress', async () => {
    renderForm('form-loading');
    await screen.findByRole('radio', { name: 'Chưa chắc chắn' });
    choose('Chưa chắc chắn');
    submit();
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Đang gửi…' }).hasAttribute('disabled')).toBe(true);
  });

  it('shows an error when the submission fails, then succeeds on retry', async () => {
    const { rerenderWith } = renderForm('form-error', true);
    await screen.findByRole('radio', { name: 'Tham dự' });
    choose('Tham dự');
    submit();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect((screen.getByRole('radio', { name: 'Tham dự' }) as HTMLInputElement).checked).toBe(true);

    rerenderWith(false);
    submit();
    expect(await screen.findByText(/Đã lưu phản hồi:/)).toBeTruthy();
  });
});
