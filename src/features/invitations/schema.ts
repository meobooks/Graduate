import { z } from 'zod';

// Placeholder view model for M1. The invitation content fields are not yet defined,
// so only fields the product spec or database design already names appear here.
const scheduleItemSchema = z.object({ time: z.string(), title: z.string() });

// The optional fields below are PROPOSED additions shown in the mock-data prototype only.
// They are not in the confirmed product specification yet (see PRODUCT_SPEC section 16).
export const invitationSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  status: z.enum(['draft', 'published', 'keepsake', 'closed']),
  eventDate: z.string(),
  eventTimezone: z.string(),
  graduateName: z.string().optional(),
  quote: z.string().optional(),
  eventTime: z.string().optional(),
  venue: z.string().optional(),
  address: z.string().optional(),
  dressCode: z.string().optional(),
  schedule: z.array(scheduleItemSchema).optional(),
  contact: z
    .object({
      phone: z.string().optional(),
      email: z.string().optional(),
      messenger: z.string().optional(),
    })
    .optional(),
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
