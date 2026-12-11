import { describe, expect, it } from 'vitest';
import { showsCountdown } from './schema.ts';

describe('showsCountdown', () => {
  it('is true only for a published invitation', () => {
    expect(showsCountdown('published')).toBe(true);
    expect(showsCountdown('keepsake')).toBe(false);
    expect(showsCountdown('draft')).toBe(false);
    expect(showsCountdown('closed')).toBe(false);
  });
});
