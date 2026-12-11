import { GUESTBOOK_MAX_LENGTH, type GuestbookMessage } from './schema.ts';

export type BodyCheck =
  | { ok: true; body: string; length: number }
  | { ok: false; error: 'empty' | 'too_long'; length: number };

/**
 * Trims and measures a message. Length counts code points, so a Vietnamese letter or an emoji
 * counts as one character, not as its UTF-16 units.
 */
export function checkBody(raw: string): BodyCheck {
  const body = raw.trim();
  const length = Array.from(body).length;
  if (length === 0) return { ok: false, error: 'empty', length };
  if (length > GUESTBOOK_MAX_LENGTH) return { ok: false, error: 'too_long', length };
  return { ok: true, body, length };
}

/** Only a Pending message may be edited or deleted by the Guest (spec section 8). */
export const canEditMessage = (message: GuestbookMessage) =>
  message.isOwn && message.status === 'pending';

export const canDeleteMessage = canEditMessage;

/**
 * A Guest may send a new message only when there is no existing one. Pending, approved and
 * hidden messages all count as existing; a deleted record does not (spec section 8).
 */
export const canSendNewMessage = (own: GuestbookMessage | null) => own === null;

/**
 * Owner moderation transitions confirmed in PRODUCT_SPEC section 8:
 * pending -> approved (Owner approves) and approved -> hidden (Owner hides).
 * Owner delete, pinning and restoring a hidden message are OPEN QUESTIONs and are not here.
 */
export const canApproveMessage = (message: GuestbookMessage) => message.status === 'pending';

export const canHideMessage = (message: GuestbookMessage) => message.status === 'approved';
