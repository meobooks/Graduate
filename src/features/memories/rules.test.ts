import { describe, expect, it } from 'vitest';
import { canSubmit, canWithdraw, memoriesAccess, moveItem } from './rules.ts';
import { approvedMemorySchema, memoriesSchema, mySubmissionSchema } from './schema.ts';

describe('memoriesAccess', () => {
  it('lets Guests view, and submit only while the Owner switch is on, when published', () => {
    expect(memoriesAccess('published', true)).toEqual({ view: true, submit: true });
    expect(memoriesAccess('published', false)).toEqual({ view: true, submit: false });
  });

  it('hides everything and refuses submissions in keepsake, even if the switch is on', () => {
    expect(memoriesAccess('keepsake', true)).toEqual({
      view: false,
      submit: false,
      reason: 'keepsake',
    });
  });

  it('shows no memory content when closed or draft', () => {
    expect(memoriesAccess('closed', true)).toMatchObject({ view: false, submit: false });
    expect(memoriesAccess('draft', true)).toMatchObject({ view: false, submit: false });
  });
});

describe('canWithdraw', () => {
  it('allows only a pending submission', () => {
    expect(canWithdraw({ status: 'pending' })).toBe(true);
    expect(canWithdraw({ status: 'approved' })).toBe(false);
    expect(canWithdraw({ status: 'rejected' })).toBe(false);
  });
});

describe('canSubmit', () => {
  it('needs consent and at least one file, and sets no upper limit', () => {
    expect(canSubmit(1, true)).toBe(true);
    expect(canSubmit(500, true)).toBe(true);
    expect(canSubmit(0, true)).toBe(false);
    expect(canSubmit(3, false)).toBe(false);
  });
});

describe('moveItem', () => {
  it('moves an item without mutating the input', () => {
    const input = ['a', 'b', 'c'];
    expect(moveItem(input, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moveItem(input, 2, 1)).toEqual(['a', 'c', 'b']);
    expect(input).toEqual(['a', 'b', 'c']);
  });

  it('ignores out-of-range moves', () => {
    expect(moveItem(['a', 'b'], 0, 5)).toEqual(['a', 'b']);
    expect(moveItem(['a', 'b'], -1, 0)).toEqual(['a', 'b']);
    expect(moveItem([], 0, 0)).toEqual([]);
  });
});

describe('Guest-facing schemas never carry sender or date', () => {
  const image = { id: 'i', src: 'x', alt: '' };

  it('rejects guest_id and created_at on an approved memory', () => {
    expect(approvedMemorySchema.safeParse({ id: 'm', images: [image] }).success).toBe(true);
    expect(
      approvedMemorySchema.safeParse({ id: 'm', images: [image], guest_id: 'g' }).success,
    ).toBe(false);
    expect(
      approvedMemorySchema.safeParse({ id: 'm', images: [image], created_at: '2027-01-01' })
        .success,
    ).toBe(false);
  });

  it('rejects a rejection reason or an unconfirmed status on the sender list', () => {
    const base = { id: 's', status: 'pending', imageCount: 1 };
    expect(mySubmissionSchema.safeParse(base).success).toBe(true);
    expect(mySubmissionSchema.safeParse({ ...base, rejection_reason: 'x' }).success).toBe(false);
    expect(mySubmissionSchema.safeParse({ ...base, status: 'withdrawn' }).success).toBe(false);
  });

  it('accepts a complete response', () => {
    expect(memoriesSchema.safeParse({ approved: [], mine: [], submissionOpen: true }).success).toBe(
      true,
    );
  });
});
