import type { AlbumMedia } from './schema.ts';

/** Images advance after this long when auto-advance is on (PRODUCT_SPEC 9.1). */
export const IMAGE_ADVANCE_MS = 7000;

export const wrapIndex = (index: number, count: number) =>
  count === 0 ? 0 : ((index % count) + count) % count;

export const nextIndex = (index: number, count: number) => wrapIndex(index + 1, count);
export const prevIndex = (index: number, count: number) => wrapIndex(index - 1, count);

/**
 * The three positions shown at once: left, centre and right. The Album loops. With fewer than three
 * media the missing sides are null, because the product spec does not define that case yet.
 */
export function coverflowSlots(index: number, count: number) {
  if (count === 0) return { left: null, center: null, right: null };
  return {
    left: count >= 3 ? prevIndex(index, count) : null,
    center: wrapIndex(index, count),
    right: count >= 2 ? nextIndex(index, count) : null,
  };
}

/**
 * Deletion fallback (PRODUCT_SPEC 9.3): the nearest remaining media by sort order. On a tie the
 * media after the deleted position is preferred. Returns an index into `remaining`, or -1.
 */
export function nearestMediaIndex(remaining: readonly AlbumMedia[], deletedSortOrder: number) {
  let best = -1;
  let bestDistance = Number.POSITIVE_INFINITY;
  remaining.forEach((media, index) => {
    const distance = Math.abs(media.sortOrder - deletedSortOrder);
    const after = media.sortOrder > deletedSortOrder;
    const bestMedia = best >= 0 ? remaining[best] : undefined;
    const bestIsAfter = bestMedia !== undefined && bestMedia.sortOrder > deletedSortOrder;
    if (distance < bestDistance || (distance === bestDistance && after && !bestIsAfter)) {
      best = index;
      bestDistance = distance;
    }
  });
  return best;
}
