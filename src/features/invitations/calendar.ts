const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

export type DateParts = { year: number; month: number; day: number };

const pad = (value: number) => String(value).padStart(2, '0');

export const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

/** Parses `YYYY-MM-DD`. Returns null for anything that is not a real calendar date. */
export function parseIsoDate(iso: string): DateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

export const weekdayName = ({ year, month, day }: DateParts) =>
  weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? '';

export const formatDate = ({ year, month, day }: DateParts) => `${pad(day)}.${pad(month)}.${year}`;

/** Cells of a month calendar that starts on Monday. `null` is an empty leading cell. */
export function monthGrid(year: number, month: number): (number | null)[] {
  const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const days = daysInMonth(year, month);
  return [
    ...Array.from({ length: offset }, () => null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ];
}

const escapeIcs = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/[,;]/g, (char) => `\\${char}`).replace(/\r?\n/g, '\\n');

type IcsInput = { title: string; date: DateParts; time?: string; location?: string };

/** A minimal single-event iCalendar file. Times are floating (no timezone), as entered. */
export function buildIcs({ title, date, time, location }: IcsInput, now = new Date()): string {
  const day = `${date.year}${pad(date.month)}${pad(date.day)}`;
  const clock = time && /^\d{2}:\d{2}$/.test(time) ? `${time.replace(':', '')}00` : null;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GRADUATE//VI',
    'BEGIN:VEVENT',
    `UID:${day}${clock ?? ''}@graduate.invalid`,
    `DTSTAMP:${stamp}`,
    clock ? `DTSTART:${day}T${clock}` : `DTSTART;VALUE=DATE:${day}`,
    `SUMMARY:${escapeIcs(title)}`,
    ...(location ? [`LOCATION:${escapeIcs(location)}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}
