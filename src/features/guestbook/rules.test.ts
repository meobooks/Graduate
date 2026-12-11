import { describe, expect, it } from 'vitest';
import {
  canApproveMessage,
  canDeleteMessage,
  canEditMessage,
  canHideMessage,
  canSendNewMessage,
  checkBody,
} from './rules.ts';
import { GUESTBOOK_MAX_LENGTH, type GuestbookMessage } from './schema.ts';

const message = (overrides: Partial<GuestbookMessage> = {}): GuestbookMessage => ({
  id: 'm1',
  invitationId: 'inv',
  authorName: 'Bạn',
  isOwn: true,
  body: 'Chúc mừng!',
  status: 'pending',
  createdAt: '2026-12-10T00:00:00.000Z',
  updatedAt: '2026-12-10T00:00:00.000Z',
  ...overrides,
});

describe('checkBody', () => {
  it('rejects an empty or whitespace-only message', () => {
    expect(checkBody('   ')).toEqual({ ok: false, error: 'empty', length: 0 });
  });

  it('trims the saved body', () => {
    expect(checkBody('  Chúc mừng  ')).toEqual({ ok: true, body: 'Chúc mừng', length: 9 });
  });

  it('accepts exactly 500 characters and rejects 501', () => {
    expect(checkBody('a'.repeat(GUESTBOOK_MAX_LENGTH)).ok).toBe(true);
    expect(checkBody('a'.repeat(GUESTBOOK_MAX_LENGTH + 1))).toMatchObject({
      ok: false,
      error: 'too_long',
      length: 501,
    });
  });

  it('counts code points, so an emoji is one character', () => {
    const emoji = '🌸'.repeat(GUESTBOOK_MAX_LENGTH);
    expect(checkBody(emoji).ok).toBe(true);
    expect(checkBody(emoji + '🌸').ok).toBe(false);
  });
});

describe('edit and delete', () => {
  it('the Guest may edit and delete only a Pending message', () => {
    expect(canEditMessage(message({ status: 'pending' }))).toBe(true);
    expect(canDeleteMessage(message({ status: 'pending' }))).toBe(true);
    expect(canEditMessage(message({ status: 'approved' }))).toBe(false);
    expect(canDeleteMessage(message({ status: 'approved' }))).toBe(false);
    expect(canEditMessage(message({ status: 'hidden' }))).toBe(false);
  });

  it('never allows changing another guest’s message', () => {
    expect(canEditMessage(message({ isOwn: false }))).toBe(false);
  });
});

describe('sending a new message', () => {
  it('is allowed only when there is no existing message', () => {
    expect(canSendNewMessage(null)).toBe(true);
    expect(canSendNewMessage(message({ status: 'pending' }))).toBe(false);
    expect(canSendNewMessage(message({ status: 'approved' }))).toBe(false);
    expect(canSendNewMessage(message({ status: 'hidden' }))).toBe(false);
  });
});

describe('owner moderation transitions', () => {
  it('the Owner may approve only a Pending message', () => {
    expect(canApproveMessage(message({ status: 'pending' }))).toBe(true);
    expect(canApproveMessage(message({ status: 'approved' }))).toBe(false);
    expect(canApproveMessage(message({ status: 'hidden' }))).toBe(false);
  });

  it('the Owner may hide only an Approved message', () => {
    expect(canHideMessage(message({ status: 'approved' }))).toBe(true);
    expect(canHideMessage(message({ status: 'pending' }))).toBe(false);
    expect(canHideMessage(message({ status: 'hidden' }))).toBe(false);
  });
});
