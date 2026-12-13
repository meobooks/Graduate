import { z } from 'zod';

// Owner view of a Guest. The password is never part of this model.
export const guestSchema = z.object({
  id: z.string().min(1),
  invitationId: z.string().min(1),
  name: z.string().min(1),
  status: z.enum(['active', 'locked', 'deleted']),
  createdAt: z.string(),
});

export type Guest = z.infer<typeof guestSchema>;

export const GUEST_NAME_MAX = 100;
export const GUEST_PASSWORD_MAX = 200;
