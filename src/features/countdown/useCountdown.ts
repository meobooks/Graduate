import { useEffect, useState } from 'react';
import { getCountdown, type CountdownState } from './countdown.ts';

const systemNow = () => new Date();

export function useCountdown(
  eventDate: string,
  timeZone: string,
  getNow: () => Date = systemNow,
): CountdownState {
  const [now, setNow] = useState(getNow);
  const state = getCountdown(eventDate, timeZone, now);
  const finished = state.phase === 'past' || state.phase === 'invalid';

  useEffect(() => {
    if (finished) return;
    // Each tick re-reads the clock, so a throttled background tab does not drift.
    const timer = setInterval(() => setNow(getNow()), 1000);
    return () => clearInterval(timer);
  }, [finished, getNow]);

  return state;
}
