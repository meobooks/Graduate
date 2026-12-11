import { z } from 'zod';

// PRODUCT_SPEC section 8 (CONFIRMED): maximum length 500 characters.
export const GUESTBOOK_MAX_LENGTH = 500;

// `deleted` is the record kept after a Guest deletes a Pending message (spec section 8).
// No `rejected` status exists (spec section 8).
export const guestbookStatuses = ['pending', 'approved', 'hidden', 'deleted'] as const;
export type GuestbookStatus = (typeof guestbookStatuses)[number];

export const guestbookMessageSchema = z.object({
  id: z.string().min(1),
  invitationId: z.string().min(1),
  authorName: z.string().min(1),
  isOwn: z.boolean(),
  body: z.string().min(1).max(GUESTBOOK_MAX_LENGTH),
  status: z.enum(guestbookStatuses),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type GuestbookMessage = z.infer<typeof guestbookMessageSchema>;

export const statusLabels: Record<GuestbookStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  hidden: 'Đang ẩn',
  deleted: 'Đã xóa',
};
