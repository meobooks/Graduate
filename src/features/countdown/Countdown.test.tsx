import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Countdown } from './Countdown.tsx';

const getNow = () => new Date();
const renderAt = (iso: string, date = '2027-06-20', zone = 'Asia/Ho_Chi_Minh') => {
  vi.setSystemTime(new Date(iso));
  render(<Countdown eventDate={date} timeZone={zone} getNow={getNow} />);
};
const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('Countdown', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('ticks, then moves to the celebration and post-event states', () => {
    renderAt('2027-06-19T16:59:58Z');
    expect(screen.getByRole('timer').textContent).toContain('02Giây');

    advance(1000);
    expect(screen.getByRole('timer').textContent).toContain('01Giây');

    advance(1000);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByRole('status').textContent).toContain('Hôm nay là ngày tốt nghiệp');

    advance(24 * 60 * 60 * 1000);
    expect(screen.getByRole('status').textContent).toBe('Sự kiện đã diễn ra');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('shows a safe message for invalid input and starts no timer', () => {
    renderAt('2027-06-01T00:00:00Z', 'bad', 'bad');
    expect(screen.getByRole('status').textContent).toBe('Chưa có thông tin thời gian sự kiện');
    expect(vi.getTimerCount()).toBe(0);
  });
});
