import { describe, expect, it } from 'vitest';
import {
  deleteGuestbookMessage,
  fetchGuestbook,
  GuestbookError,
  setOwnStatusForTests,
  submitGuestbookMessage,
  updateGuestbookMessage,
} from './mockData.ts';
import { GUESTBOOK_MAX_LENGTH } from './schema.ts';

const code = (promise: Promise<unknown>) =>
  promise.then(
    () => null,
    (error: unknown) => (error instanceof GuestbookError ? error.code : error),
  );

describe('guestbook mock store', () => {
  it('shows approved seed messages from others on a published invitation', async () => {
    const { approved, own } = await fetchGuestbook('demo');
    expect(approved.length).toBeGreaterThanOrEqual(3);
    expect(approved.every((m) => m.status === 'approved')).toBe(true);
    expect(own).toBeNull();
  });

  it('a Guest sends one message, which starts as Pending', async () => {
    const created = await submitGuestbookMessage('gb-send', 'Chúc mừng bạn!');
    expect(created).toMatchObject({ status: 'pending', isOwn: true, body: 'Chúc mừng bạn!' });
    expect((await fetchGuestbook('gb-send')).own?.status).toBe('pending');
  });

  it('refuses a second message while one still exists', async () => {
    await submitGuestbookMessage('gb-second', 'Lần một');
    expect(await code(submitGuestbookMessage('gb-second', 'Lần hai'))).toBe('exists');
  });

  it('rejects an empty message and one over 500 characters', async () => {
    expect(await code(submitGuestbookMessage('gb-empty', '   '))).toBe('empty');
    expect(
      await code(submitGuestbookMessage('gb-long', 'a'.repeat(GUESTBOOK_MAX_LENGTH + 1))),
    ).toBe('too_long');
  });

  it('a Pending message can be edited', async () => {
    const created = await submitGuestbookMessage('gb-edit', 'Bản đầu');
    const updated = await updateGuestbookMessage('gb-edit', created.id, 'Bản sửa');
    expect(updated.body).toBe('Bản sửa');
    expect((await fetchGuestbook('gb-edit')).own?.body).toBe('Bản sửa');
  });

  it('a Pending message can be deleted, and the Guest may then send a new one', async () => {
    const created = await submitGuestbookMessage('gb-delete', 'Sẽ xóa');
    const deleted = await deleteGuestbookMessage('gb-delete', created.id);
    expect(deleted.status).toBe('deleted');
    expect((await fetchGuestbook('gb-delete')).own).toBeNull();
    await expect(submitGuestbookMessage('gb-delete', 'Lời chúc mới')).resolves.toMatchObject({
      status: 'pending',
    });
  });

  it('an approved message cannot be edited or deleted', async () => {
    const created = await submitGuestbookMessage('gb-locked', 'Đã duyệt');
    setOwnStatusForTests('gb-locked', 'approved');
    expect(await code(updateGuestbookMessage('gb-locked', created.id, 'Sửa'))).toBe('not_editable');
    expect(await code(deleteGuestbookMessage('gb-locked', created.id))).toBe('not_editable');
    expect((await fetchGuestbook('gb-locked')).approved.some((m) => m.id === created.id)).toBe(
      true,
    );
  });

  it('a hidden message still counts as existing, so no new one can be sent', async () => {
    await submitGuestbookMessage('gb-hidden', 'Sẽ bị ẩn');
    setOwnStatusForTests('gb-hidden', 'hidden');
    expect(await code(submitGuestbookMessage('gb-hidden', 'Lời chúc mới'))).toBe('hidden');
  });

  it('a failed save throws and leaves the stored message unchanged', async () => {
    const created = await submitGuestbookMessage('gb-fail', 'Giữ nguyên');
    expect(await code(updateGuestbookMessage('gb-fail', created.id, 'Thử', { fail: true }))).toBe(
      'network',
    );
    expect((await fetchGuestbook('gb-fail')).own?.body).toBe('Giữ nguyên');
  });
});
