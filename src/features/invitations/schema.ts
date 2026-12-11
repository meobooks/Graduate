import { z } from 'zod';

// Placeholder view model for M1. The invitation content fields are not yet defined,
// so only fields the product spec or database design already names appear here.
export const invitationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(['draft', 'published', 'keepsake', 'closed']),
  eventDate: z.string(),
  eventTimezone: z.string(),
});

export type Invitation = z.infer<typeof invitationSchema>;
export type InvitationStatus = Invitation['status'];

export const statusLabels: Record<InvitationStatus, string> = {
  draft: 'Bản nháp',
  published: 'Đã xuất bản',
  keepsake: 'Lưu niệm',
  closed: 'Đã đóng',
};

/** The countdown is hidden in Keepsake; draft and closed give Guests no event content. */
export const showsCountdown = (status: InvitationStatus) => status === 'published';
