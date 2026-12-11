import { describe, expect, it } from 'vitest';
import {
  countByStatus,
  filterInvitations,
  isStatusFilter,
  normalizeText,
  recentInvitations,
} from './filter.ts';
import { addDraftInvitation, buildDraftInvitation, fetchInvitations } from './mockData.ts';
import type { Invitation } from './schema.ts';

const metrics = {
  guests: 0,
  rsvpAttending: 0,
  guestbookMessages: 0,
  albumMedia: 0,
  pendingMemories: 0,
};

const sample: Invitation[] = [
  {
    id: 'a',
    title: 'Lễ tốt nghiệp (mẫu)',
    status: 'published',
    eventDate: '2027-01-10',
    eventTimezone: 'Asia/Ho_Chi_Minh',
    updatedAt: '2026-12-10',
    metrics,
  },
  {
    id: 'b',
    title: 'Tốt nghiệp Đại học Kinh tế',
    status: 'draft',
    eventDate: '2027-02-01',
    eventTimezone: 'Asia/Ho_Chi_Minh',
    updatedAt: '2026-12-08',
    metrics,
  },
  {
    id: 'c',
    title: 'Buổi chia tay lớp 12A',
    status: 'closed',
    eventDate: '2026-10-01',
    eventTimezone: 'Asia/Ho_Chi_Minh',
    updatedAt: '2026-12-11',
    metrics,
  },
];

describe('normalizeText', () => {
  it('removes Vietnamese diacritics and case, including đ', () => {
    expect(normalizeText('  Lễ Tốt Nghiệp  ')).toBe('le tot nghiep');
    expect(normalizeText('Đại học')).toBe('dai hoc');
  });
});

describe('filterInvitations', () => {
  it('matches a title without diacritics', () => {
    expect(
      filterInvitations(sample, { query: 'tot nghiep', status: 'all' }).map((i) => i.id),
    ).toEqual(['a', 'b']);
  });

  it('filters by status', () => {
    expect(filterInvitations(sample, { query: '', status: 'draft' }).map((i) => i.id)).toEqual([
      'b',
    ]);
  });

  it('combines query and status', () => {
    expect(filterInvitations(sample, { query: 'tot nghiep', status: 'closed' })).toEqual([]);
  });

  it('returns everything for an empty query and "all"', () => {
    expect(filterInvitations(sample, { query: '  ', status: 'all' })).toHaveLength(3);
  });
});

describe('countByStatus', () => {
  it('counts every status, including zero', () => {
    expect(countByStatus(sample)).toEqual({
      all: 3,
      draft: 1,
      published: 1,
      keepsake: 0,
      closed: 1,
    });
  });
});

describe('recentInvitations', () => {
  it('sorts by updatedAt, newest first, and applies the limit', () => {
    expect(recentInvitations(sample, 2).map((i) => i.id)).toEqual(['c', 'a']);
  });
});

describe('isStatusFilter', () => {
  it('accepts only known filter values', () => {
    expect(isStatusFilter('keepsake')).toBe(true);
    expect(isStatusFilter('all')).toBe(true);
    expect(isStatusFilter('rejected')).toBe(false);
    expect(isStatusFilter(null)).toBe(false);
  });
});

describe('mock data', () => {
  it('provides several invitations with every status', async () => {
    const all = await fetchInvitations();
    expect(all.length).toBeGreaterThanOrEqual(4);
    expect(new Set(all.map((i) => i.status))).toEqual(
      new Set(['draft', 'published', 'keepsake', 'closed']),
    );
  });

  it('keeps the demo invitation id used by the Guest routes and E2E tests', async () => {
    expect((await fetchInvitations()).some((i) => i.id === 'demo')).toBe(true);
  });

  it('builds a valid draft that starts with empty metrics', () => {
    const draft = buildDraftInvitation(sample, Date.UTC(2026, 11, 11));
    expect(draft.status).toBe('draft');
    expect(draft.title).toBe('Thiệp mới 4 (mẫu)');
    expect(draft.metrics.guests).toBe(0);
  });

  it('persists a created draft across later fetches', async () => {
    const before = (await fetchInvitations()).length;
    const created = addDraftInvitation(Date.UTC(2026, 11, 11));
    const after = await fetchInvitations();
    expect(after).toHaveLength(before + 1);
    expect(after.some((i) => i.id === created.id)).toBe(true);
  });

  it('gives two drafts created at the same instant different ids', () => {
    const now = Date.UTC(2026, 11, 11);
    const first = buildDraftInvitation(sample, now);
    const second = buildDraftInvitation(sample, now);
    expect(first.id).not.toBe(second.id);
  });
});
