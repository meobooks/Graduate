import { z } from 'zod';

// PRODUCT_SPEC section 9 (CONFIRMED): one Album per Invitation; images and videos share it.
export const mediaKinds = ['image', 'video'] as const;

export const albumMediaSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(mediaKinds),
  title: z.string().min(1),
  caption: z.string(),
  sortOrder: z.number().int(),
  /** Videos only. Mock playback length; a real video length is not defined yet. */
  durationSeconds: z.number().positive().optional(),
  motif: z.enum(['gate', 'sakura', 'lantern', 'mountain', 'cap']),
});

export const albumSchema = z.object({
  invitationId: z.string().min(1),
  title: z.string().min(1),
  introduction: z.string(),
  media: z.array(albumMediaSchema),
});

export type AlbumMedia = z.infer<typeof albumMediaSchema>;
export type Album = z.infer<typeof albumSchema>;
