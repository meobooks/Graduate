import { describe, expect, it } from 'vitest';
import { coverflowSlots, nearestMediaIndex, nextIndex, prevIndex, wrapIndex } from './carousel.ts';
import type { AlbumMedia } from './schema.ts';

const media = (sortOrders: number[]): AlbumMedia[] =>
  sortOrders.map((sortOrder) => ({
    id: `m${sortOrder}`,
    kind: 'image',
    title: `t${sortOrder}`,
    caption: '',
    sortOrder,
    motif: 'gate',
  }));

describe('looping', () => {
  it('wraps forward and backward around the Album', () => {
    expect(nextIndex(6, 7)).toBe(0);
    expect(prevIndex(0, 7)).toBe(6);
    expect(wrapIndex(-1, 7)).toBe(6);
    expect(wrapIndex(0, 0)).toBe(0);
  });
});

describe('coverflow slots', () => {
  it('shows three media at once: left, centre and right, looping at the edges', () => {
    expect(coverflowSlots(0, 7)).toEqual({ left: 6, center: 0, right: 1 });
    expect(coverflowSlots(3, 7)).toEqual({ left: 2, center: 3, right: 4 });
    expect(coverflowSlots(6, 7)).toEqual({ left: 5, center: 6, right: 0 });
  });

  it('does not invent missing sides when there are fewer than three media (undefined in the spec)', () => {
    expect(coverflowSlots(0, 2)).toEqual({ left: null, center: 0, right: 1 });
    expect(coverflowSlots(0, 1)).toEqual({ left: null, center: 0, right: null });
    expect(coverflowSlots(0, 0)).toEqual({ left: null, center: null, right: null });
  });
});

describe('deletion fallback (PRODUCT_SPEC 9.3)', () => {
  it('picks the nearest remaining media by sort order', () => {
    // Remaining sort orders after deleting position 4: 1, 2, 3, 6, 7.
    const remaining = media([1, 2, 3, 6, 7]);
    expect(remaining[nearestMediaIndex(remaining, 4)]?.sortOrder).toBe(3);
  });

  it('prefers the media after the deleted position on a tie', () => {
    // Deleted position 4 sits between 3 and 5: both are distance 1, so 5 wins.
    const remaining = media([1, 2, 3, 5]);
    expect(remaining[nearestMediaIndex(remaining, 4)]?.sortOrder).toBe(5);
  });

  it('returns -1 when no valid media remains', () => {
    expect(nearestMediaIndex([], 4)).toBe(-1);
  });
});
