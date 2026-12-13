import { z } from 'zod';

// Options and the one-current-response rule follow PRODUCT_SPEC section 7 (CONFIRMED).
export const rsvpChoices = ['attending', 'not_attending', 'maybe'] as const;
export const rsvpChoiceSchema = z.enum(rsvpChoices);
export type RsvpChoice = z.infer<typeof rsvpChoiceSchema>;

export const rsvpLabels: Record<RsvpChoice, string> = {
  attending: 'Mình sẽ đến',
  not_attending: 'Mình không đến được',
  maybe: 'Mình chưa chắc',
};

export const rsvpResponseSchema = z.object({
  invitationId: z.string().min(1),
  choice: rsvpChoiceSchema,
  updatedAt: z.string(),
});

export type RsvpResponse = z.infer<typeof rsvpResponseSchema>;
