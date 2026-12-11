import { beforeEach, describe, expect, it } from 'vitest';
import { loadProgress, saveProgress, startIndex, type AlbumProgress } from './progress.ts';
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

const saved = (overrides: Partial<AlbumProgress> = {}): AlbumProgress => ({
  currentId: 'm3',
  currentSortOrder: 3,
  autoAdvance: true,
  videoMs: 1500,
  ...overrides,
});

describe('album progress storage', () => {
  beforeEach(() => window.localStorage.clear());

  it('saves and loads progress per invitation', () => {
    saveProgress('inv-a', saved());
    expect(loadProgress('inv-a')).toEqual(saved());
    expect(loadProgress('inv-b')).toBeNull();
  });

  it('ignores stored data that does not match the schema', () => {
    window.localStorage.setItem('graduate:album-progress:inv-c', '{"currentId": 5}');
    expect(loadProgress('inv-c')).toBeNull();
  });

  it('ignores stored text that is not JSON', () => {
    window.localStorage.setItem('graduate:album-progress:inv-d', 'not json');
    expect(loadProgress('inv-d')).toBeNull();
  });
});

describe('startIndex', () => {
  it('starts at the first media with no saved progress', () => {
    expect(startIndex(media([1, 2, 3]), null)).toBe(0);
  });

  it('resumes at the saved media', () => {
    expect(startIndex(media([1, 2, 3]), saved({ currentId: 'm2', currentSortOrder: 2 }))).toBe(1);
  });

  it('falls back to the nearest remaining media when the saved one was deleted', () => {
    // m3 was deleted; the Album now holds 1, 2, 4, 5.
    expect(startIndex(media([1, 2, 4, 5]), saved({ currentId: 'm3', currentSortOrder: 3 }))).toBe(
      2,
    );
  });

  it('starts at the first media when the Album is empty', () => {
    expect(startIndex([], saved())).toBe(0);
  });
});
