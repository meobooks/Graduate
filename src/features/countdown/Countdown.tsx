import { useCountdown } from './useCountdown.ts';

type Props = {
  eventDate: string;
  timeZone: string;
  /** Injectable clock for tests. Pass a stable function. */
  getNow?: () => Date;
};

const units = [
  ['days', 'Ngày'],
  ['hours', 'Giờ'],
  ['minutes', 'Phút'],
  ['seconds', 'Giây'],
] as const;

function Message({ children }: { children: string }) {
  return (
    <p role="status" className="font-display text-center text-xl font-bold text-accent">
      {children}
    </p>
  );
}

export function Countdown({ eventDate, timeZone, getNow }: Props) {
  const state = useCountdown(eventDate, timeZone, getNow);

  if (state.phase === 'invalid') return <Message>Chưa có thông tin thời gian sự kiện</Message>;
  if (state.phase === 'today') return <Message>🎓 Hôm nay là ngày tốt nghiệp! 🌸</Message>;
  if (state.phase === 'past') return <Message>Sự kiện đã diễn ra</Message>;

  return (
    <div role="timer" aria-label="Đếm ngược đến ngày tốt nghiệp" className="grid grid-cols-4 gap-2">
      {units.map(([key, label]) => (
        <div key={key} className="rounded-token bg-accent-soft px-1 py-3 text-center">
          <span className="font-display block text-2xl font-bold tabular-nums text-ink">
            {String(state[key]).padStart(2, '0')}
          </span>
          <span className="text-xs text-muted">{label}</span>
        </div>
      ))}
    </div>
  );
}
