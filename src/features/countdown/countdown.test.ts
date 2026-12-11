import { describe, expect, it } from 'vitest';
import { getCountdown } from './countdown.ts';

const HCM = 'Asia/Ho_Chi_Minh'; // UTC+7, no DST
const at = (iso: string) => new Date(iso);

describe('before the event day', () => {
  it('counts down to 00:00 of the event date in the event timezone', () => {
    // 2027-06-14 22:58:57 in Ho Chi Minh City
    expect(getCountdown('2027-06-20', HCM, at('2027-06-14T15:58:57Z'))).toEqual({
      phase: 'upcoming',
      days: 5,
      hours: 1,
      minutes: 1,
      seconds: 3,
    });
  });

  it('shows one second, never zero or negative, just before midnight', () => {
    expect(getCountdown('2027-06-20', HCM, at('2027-06-19T16:59:59.999Z'))).toEqual({
      phase: 'upcoming',
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 1,
    });
  });
});

describe('timezone boundaries', () => {
  it('switches to the event day at local midnight, not UTC midnight', () => {
    expect(getCountdown('2027-06-20', HCM, at('2027-06-19T17:00:00Z'))).toEqual({
      phase: 'today',
    });
  });

  it('gives different phases for one instant in different zones', () => {
    const instant = at('2027-06-19T20:00:00Z');
    expect(getCountdown('2027-06-20', HCM, instant).phase).toBe('today');
    expect(getCountdown('2027-06-20', 'America/New_York', instant).phase).toBe('upcoming');
    expect(getCountdown('2027-06-19', 'Pacific/Auckland', instant).phase).toBe('past');
  });

  it('handles a day on which DST skips midnight', () => {
    // Santiago jumps from 23:59:59 to 01:00 as 2027-09-05 begins (04:00 UTC).
    expect(getCountdown('2027-09-05', 'America/Santiago', at('2027-09-05T03:59:00Z'))).toEqual({
      phase: 'upcoming',
      days: 0,
      hours: 0,
      minutes: 1,
      seconds: 0,
    });
  });

  it('counts real elapsed time across a DST change', () => {
    // New York loses an hour on 2027-03-14, so these two midnights are 47 hours apart.
    expect(getCountdown('2027-03-15', 'America/New_York', at('2027-03-13T05:00:00Z'))).toEqual({
      phase: 'upcoming',
      days: 1,
      hours: 23,
      minutes: 0,
      seconds: 0,
    });
  });
});

describe('event day and after', () => {
  it('celebrates until the last millisecond of the event date', () => {
    expect(getCountdown('2027-06-20', HCM, at('2027-06-20T16:59:59.999Z')).phase).toBe('today');
  });

  it('is past once the event date ends in the event timezone', () => {
    expect(getCountdown('2027-06-20', HCM, at('2027-06-20T17:00:00Z'))).toEqual({ phase: 'past' });
  });
});

describe('invalid input', () => {
  const now = at('2027-06-01T00:00:00Z');

  it.each([
    '',
    'not-a-date',
    '2027-02-30',
    '2027-13-01',
    '2027-6-20',
    '2027-06-20T10:00:00Z',
    '0099-01-01',
    undefined,
    null,
    20270620,
  ])('rejects the date %j', (date) => {
    expect(getCountdown(date, HCM, now)).toEqual({ phase: 'invalid' });
  });

  it.each(['', 'Mars/Olympus', '+07:00', undefined, null])('rejects the timezone %j', (zone) => {
    expect(getCountdown('2027-06-20', zone, now)).toEqual({ phase: 'invalid' });
  });

  it('rejects an invalid clock value', () => {
    expect(getCountdown('2027-06-20', HCM, new Date(Number.NaN))).toEqual({ phase: 'invalid' });
  });
});
