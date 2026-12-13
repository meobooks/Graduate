import {
  canApproveMessage,
  canEditMessage,
  canHideMessage,
  canSendNewMessage,
  checkBody,
} from './rules.ts';
import { guestbookMessageSchema, type GuestbookMessage, type GuestbookStatus } from './schema.ts';

// PROTOTYPE PREVIEW ONLY. Messages are held in memory in the browser and are not connected to
// Supabase or any backend. A reload starts again from the seed data below.
// Owner moderation is not implemented here: the seed data already shows approved messages.

const MOCK_LATENCY_MS = 400;

export type GuestbookErrorCode =
  | 'empty'
  | 'too_long'
  | 'exists'
  | 'hidden'
  | 'not_editable'
  | 'not_found'
  | 'invalid_transition'
  | 'network';

export class GuestbookError extends Error {
  constructor(readonly code: GuestbookErrorCode) {
    super(`Guestbook error: ${code}`);
    this.name = 'GuestbookError';
  }
}

const at = (daysAgo: number) => new Date(Date.UTC(2026, 11, 11 - daysAgo, 9)).toISOString();

function seedMessages(): GuestbookMessage[] {
  const others = (invitationId: string, bodies: string[]) =>
    bodies.map((body, index) => ({
      id: `${invitationId}-seed-${index + 1}`,
      invitationId,
      authorName: `Khách mời ${String.fromCharCode(65 + index)}`,
      isOwn: false,
      body,
      status: 'approved' as const,
      createdAt: at(10 - index),
      updatedAt: at(10 - index),
    }));

  return [
    ...others('demo', [
      'Chúc mừng bạn tốt nghiệp! (mẫu)',
      'Chúc bạn có một ngày lễ thật vui và nhiều kỷ niệm đẹp. (mẫu)',
      'Hẹn gặp lại bạn ở buổi lễ nhé! (mẫu)',
    ]),
    ...others('demo-guest-own', ['Chúc mừng thành tích của bạn! (mẫu)']),
    // Messages waiting for Owner moderation (mock). They are not approved, so Guests do not see them.
    {
      id: 'demo-pending-1',
      invitationId: 'demo',
      authorName: 'Khách mời D',
      isOwn: false,
      body: 'Mong được gặp bạn trong buổi lễ! (mẫu)',
      status: 'pending',
      createdAt: at(2),
      updatedAt: at(2),
    },
    {
      id: 'demo-pending-2',
      invitationId: 'demo',
      authorName: 'Khách mời E',
      isOwn: false,
      body: 'Chúc mừng bạn đã hoàn thành chặng đường này. (mẫu)',
      status: 'pending',
      createdAt: at(1),
      updatedAt: at(1),
    },
    {
      id: 'demo-hidden-1',
      invitationId: 'demo',
      authorName: 'Khách mời F',
      isOwn: false,
      body: 'Lời chúc mẫu đã được ẩn bởi Owner. (mẫu)',
      status: 'hidden',
      createdAt: at(3),
      updatedAt: at(3),
    },
    {
      id: 'demo-guest-own-approved',
      invitationId: 'demo-guest-own',
      authorName: 'Bạn',
      isOwn: true,
      body: 'Cảm ơn mọi người đã đồng hành cùng mình! (mẫu)',
      status: 'approved',
      createdAt: at(1),
      updatedAt: at(1),
    },
  ];
}

let store: GuestbookMessage[] | null = null;
let sequence = 0;

const all = () => (store ??= seedMessages());
const nowIso = () => new Date().toISOString();
const delay = () => new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));

const byCreatedAt = (a: GuestbookMessage, b: GuestbookMessage) =>
  a.createdAt.localeCompare(b.createdAt);

/** The Guest's own message that still counts as existing (not deleted). */
function ownExisting(invitationId: string): GuestbookMessage | null {
  return (
    all().find(
      (message) =>
        message.invitationId === invitationId && message.isOwn && message.status !== 'deleted',
    ) ?? null
  );
}

function replace(next: GuestbookMessage): GuestbookMessage {
  const parsed = guestbookMessageSchema.parse(next);
  store = all().map((message) => (message.id === parsed.id ? parsed : message));
  return parsed;
}

/** Approved messages for everyone, plus the Guest's own message if it exists and is not deleted. */
export async function fetchGuestbook(invitationId: string) {
  const visible = all().filter(
    (message) => message.invitationId === invitationId && message.status !== 'deleted',
  );
  const own = ownExisting(invitationId);
  return {
    approved: visible.filter((message) => message.status === 'approved').sort(byCreatedAt),
    own: own ? guestbookMessageSchema.parse(own) : null,
  };
}

export async function submitGuestbookMessage(
  invitationId: string,
  rawBody: string,
  { fail = false }: { fail?: boolean } = {},
): Promise<GuestbookMessage> {
  await delay();
  if (fail) throw new GuestbookError('network');

  const check = checkBody(rawBody);
  if (!check.ok) throw new GuestbookError(check.error);

  const own = ownExisting(invitationId);
  if (!canSendNewMessage(own)) {
    throw new GuestbookError(own?.status === 'hidden' ? 'hidden' : 'exists');
  }

  sequence += 1;
  const now = nowIso();
  const created = guestbookMessageSchema.parse({
    id: `gb-${sequence}`,
    invitationId,
    authorName: 'Bạn',
    isOwn: true,
    body: check.body,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  });
  store = [...all(), created];
  return created;
}

export async function updateGuestbookMessage(
  invitationId: string,
  id: string,
  rawBody: string,
  { fail = false }: { fail?: boolean } = {},
): Promise<GuestbookMessage> {
  await delay();
  if (fail) throw new GuestbookError('network');

  const current = all().find(
    (message) => message.id === id && message.invitationId === invitationId,
  );
  if (!current || !canEditMessage(current)) throw new GuestbookError('not_editable');

  const check = checkBody(rawBody);
  if (!check.ok) throw new GuestbookError(check.error);

  return replace({ ...current, body: check.body, updatedAt: nowIso() });
}

/** The record is kept with status `deleted`, so the Guest may send a new message afterwards. */
export async function deleteGuestbookMessage(
  invitationId: string,
  id: string,
  { fail = false }: { fail?: boolean } = {},
): Promise<GuestbookMessage> {
  await delay();
  if (fail) throw new GuestbookError('network');

  const current = all().find(
    (message) => message.id === id && message.invitationId === invitationId,
  );
  if (!current || !canEditMessage(current)) throw new GuestbookError('not_editable');

  return replace({ ...current, status: 'deleted' satisfies GuestbookStatus, updatedAt: nowIso() });
}

/** Owner view: every message that still exists, whatever its status. Deleted records are excluded. */
export async function fetchOwnerGuestbook(invitationId: string): Promise<GuestbookMessage[]> {
  return all()
    .filter((message) => message.invitationId === invitationId && message.status !== 'deleted')
    .sort(byCreatedAt)
    .map((message) => guestbookMessageSchema.parse(message));
}

/** Owner approves a Pending message, or hides an Approved one. Nothing else is changed here. */
export async function moderateGuestbookMessage(
  invitationId: string,
  id: string,
  action: 'approve' | 'hide',
  { fail = false }: { fail?: boolean } = {},
): Promise<GuestbookMessage> {
  await delay();
  if (fail) throw new GuestbookError('network');

  const current = all().find(
    (message) => message.id === id && message.invitationId === invitationId,
  );
  if (!current) throw new GuestbookError('not_found');

  if (action === 'approve') {
    if (!canApproveMessage(current)) throw new GuestbookError('invalid_transition');
    return replace({ ...current, status: 'approved', updatedAt: nowIso() });
  }
  if (!canHideMessage(current)) throw new GuestbookError('invalid_transition');
  return replace({ ...current, status: 'hidden', updatedAt: nowIso() });
}

/**
 * Test helper only. Stands in for the Owner moderating the Guest's message (approve or hide),
 * which is not implemented in the Guest prototype.
 */
export function setOwnStatusForTests(invitationId: string, status: GuestbookStatus) {
  const own = ownExisting(invitationId);
  if (!own) throw new Error(`No own message for ${invitationId}`);
  replace({ ...own, status, updatedAt: nowIso() });
}
