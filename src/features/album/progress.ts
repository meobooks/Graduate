import { z } from 'zod';
import { nearestMediaIndex } from './carousel.ts';
import type { AlbumMedia } from './schema.ts';

// PRODUCT_SPEC 9.1: progress is saved per Guest and Invitation. The prototype has no Guest
// account, so it stores the progress per browser in localStorage.
const progressSchema = z.object({
  currentId: z.string().nullable(),
  currentSortOrder: z.number().int().nullable(),
  autoAdvance: z.boolean(),
  videoMs: z.number().nonnegative(),
});

export type AlbumProgress = z.infer<typeof progressSchema>;

const keyFor = (invitationId: string) => `graduate:album-progress:${invitationId}`;

export function loadProgress(invitationId: string): AlbumProgress | null {
  try {
    const raw = window.localStorage.getItem(keyFor(invitationId));
    if (!raw) return null;
    const parsed = progressSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveProgress(invitationId: string, progress: AlbumProgress) {
  try {
    window.localStorage.setItem(keyFor(invitationId), JSON.stringify(progress));
  } catch {
    // Storage may be unavailable (private mode, quota). The Album still works without saving.
  }
}

/**
 * Where to start. If the saved media still exists, use it. If it was deleted, move to the nearest
 * remaining media by sort order (PRODUCT_SPEC 9.3). Otherwise start at the first media.
 */
export function startIndex(media: readonly AlbumMedia[], saved: AlbumProgress | null): number {
  if (media.length === 0) return 0;
  if (!saved) return 0;
  if (saved.currentId) {
    const found = media.findIndex((item) => item.id === saved.currentId);
    if (found >= 0) return found;
  }
  if (saved.currentSortOrder !== null) {
    const nearest = nearestMediaIndex(media, saved.currentSortOrder);
    if (nearest >= 0) return nearest;
  }
  return 0;
}
