export type CountdownParts = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

export type CountdownState =
  | ({ phase: 'upcoming' } & CountdownParts)
  | { phase: 'today' }
  | { phase: 'past' }
  | { phase: 'invalid' };

const HOUR_MS = 3_600_000;

function parseEventDate(value: unknown): { text: string; utcMidnight: number } | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (year < 1970) return null;
  const utcMidnight = Date.UTC(year, month - 1, day);
  // Date.UTC rolls 2027-02-30 over into March, so round-trip to reject impossible dates.
  if (new Date(utcMidnight).toISOString().slice(0, 10) !== value) return null;
  return { text: value, utcMidnight };
}

/** Returns a function giving the calendar date (YYYY-MM-DD) of an instant in the zone. */
function calendarIn(timeZone: unknown): ((instant: number) => string) | null {
  // Only IANA names are accepted; some engines would also take offsets such as "+07:00".
  if (typeof timeZone !== 'string' || !/^[A-Za-z]/.test(timeZone)) return null;
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return null;
  }
  return (instant) => {
    const parts = format.formatToParts(instant);
    const get = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((part) => part.type === type)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
  };
}

/**
 * First instant (to the second) whose date in the zone is the event date or later.
 * Searching, instead of adding a UTC offset, stays correct when DST skips midnight.
 */
function startOfDay(utcMidnight: number, date: string, dateAt: (instant: number) => string) {
  let low = (utcMidnight - 48 * HOUR_MS) / 1000;
  let high = (utcMidnight + 48 * HOUR_MS) / 1000;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (dateAt(middle * 1000) >= date) high = middle;
    else low = middle + 1;
  }
  return low * 1000;
}

export function getCountdown(eventDate: unknown, timeZone: unknown, now: Date): CountdownState {
  const date = parseEventDate(eventDate);
  const dateAt = calendarIn(timeZone);
  const nowMs = now.getTime();
  if (!date || !dateAt || Number.isNaN(nowMs)) return { phase: 'invalid' };

  const today = dateAt(nowMs);
  if (today === date.text) return { phase: 'today' };
  if (today > date.text) return { phase: 'past' };

  const target = startOfDay(date.utcMidnight, date.text, dateAt);
  const total = Math.max(0, Math.ceil((target - nowMs) / 1000));
  return {
    phase: 'upcoming',
    days: Math.floor(total / 86_400),
    hours: Math.floor(total / 3_600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}
