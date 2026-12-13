import { describe, expect, it } from 'vitest';
import { buildIcs, formatDate, monthGrid, parseIsoDate, weekdayName } from './calendar.ts';

describe('parseIsoDate', () => {
  it('accepts a real date and rejects impossible ones', () => {
    expect(parseIsoDate('2026-12-26')).toEqual({ year: 2026, month: 12, day: 26 });
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('26/12/2026')).toBeNull();
  });
});

describe('date labels', () => {
  it('names the weekday and formats the date', () => {
    const date = { year: 2026, month: 12, day: 26 };
    expect(weekdayName(date)).toBe('Thứ Bảy');
    expect(formatDate(date)).toBe('26.12.2026');
  });
});

describe('monthGrid', () => {
  it('starts on Monday with leading empty cells', () => {
    const grid = monthGrid(2026, 12);
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe(1);
    expect(grid).toHaveLength(32);
    expect(grid.at(-1)).toBe(31);
  });
});

describe('buildIcs', () => {
  it('writes a timed event with escaped text', () => {
    const ics = buildIcs(
      { title: 'Lễ, tốt nghiệp', date: { year: 2026, month: 12, day: 26 }, time: '10:00' },
      new Date('2026-01-01T00:00:00Z'),
    );
    expect(ics).toContain('DTSTART:20261226T100000');
    expect(ics).toContain('SUMMARY:Lễ\\, tốt nghiệp');
    expect(ics).toContain('DTSTAMP:20260101T000000Z');
  });

  it('falls back to an all-day event without a valid time', () => {
    const ics = buildIcs({ title: 'Lễ', date: { year: 2026, month: 12, day: 26 }, time: 'x' });
    expect(ics).toContain('DTSTART;VALUE=DATE:20261226');
  });
});
