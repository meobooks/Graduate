import { describe, expect, it } from 'vitest';
import {
  deleteGuestbookMessage,
  fetchGuestbook,
  fetchOwnerGuestbook,
  GuestbookError,
  moderateGuestbookMessage,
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

describe('owner moderation in the mock store', () => {
  it('the Owner list shows pending, approved and hidden messages, but not deleted ones', async () => {
    const statuses = new Set((await fetchOwnerGuestbook('demo')).map((m) => m.status));
    expect(statuses).toEqual(new Set(['pending', 'approved', 'hidden']));

    const created = await submitGuestbookMessage('gb-owner-list', 'Sẽ bị xóa');
    await deleteGuestbookMessage('gb-owner-list', created.id);
    expect(await fetchOwnerGuestbook('gb-owner-list')).toEqual([]);
  });

  it('the Owner approves a Pending message, and the Guest then sees it', async () => {
    const before = await fetchGuestbook('demo');
    expect(before.approved.some((m) => m.id === 'demo-pending-2')).toBe(false);

    const approved = await moderateGuestbookMessage('demo', 'demo-pending-2', 'approve');
    expect(approved.status).toBe('approved');
    const after = await fetchGuestbook('demo');
    expect(after.approved.some((m) => m.id === 'demo-pending-2')).toBe(true);
  });

  it('the Owner hides an Approved message, and the Guest no longer sees it', async () => {
    await moderateGuestbookMessage('demo', 'demo-pending-1', 'approve');
    expect((await fetchGuestbook('demo')).approved.some((m) => m.id === 'demo-pending-1')).toBe(
      true,
    );

    const hidden = await moderateGuestbookMessage('demo', 'demo-pending-1', 'hide');
    expect(hidden.status).toBe('hidden');
    expect((await fetchGuestbook('demo')).approved.some((m) => m.id === 'demo-pending-1')).toBe(
      false,
    );
  });

  it('approving a message that is not Pending is refused', async () => {
    expect(await code(moderateGuestbookMessage('demo', 'demo-hidden-1', 'approve'))).toBe(
      'invalid_transition',
    );
  });

  it('hiding a message that is not Approved is refused', async () => {
    expect(await code(moderateGuestbookMessage('demo', 'demo-hidden-1', 'hide'))).toBe(
      'invalid_transition',
    );
  });

  it('an unknown message id is refused', async () => {
    expect(await code(moderateGuestbookMessage('demo', 'missing-id', 'approve'))).toBe('not_found');
  });

  it('a failed moderation leaves the message unchanged', async () => {
    await expect(
      moderateGuestbookMessage('demo', 'demo-hidden-1', 'approve', { fail: true }),
    ).rejects.toBeInstanceOf(GuestbookError);
    expect((await fetchOwnerGuestbook('demo')).find((m) => m.id === 'demo-hidden-1')?.status).toBe(
      'hidden',
    );
  });

  it('when the Owner approves the Guest\u2019s own pending message, the Guest can no longer edit it', async () => {
    const created = await submitGuestbookMessage('gb-owner-own', 'Lời chúc của tôi');
    await moderateGuestbookMessage('gb-owner-own', created.id, 'approve');
    const { approved, own } = await fetchGuestbook('gb-owner-own');
    expect(own?.status).toBe('approved');
    expect(approved.some((m) => m.id === created.id)).toBe(true);
    expect(await code(updateGuestbookMessage('gb-owner-own', created.id, 'Sửa'))).toBe(
      'not_editable',
    );
    expect(await code(deleteGuestbookMessage('gb-owner-own', created.id))).toBe('not_editable');
  });
});
