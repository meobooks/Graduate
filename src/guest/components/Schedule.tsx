import type { Invitation } from '../../features/invitations/schema.ts';
import { Card } from '../../shared/components/Card.tsx';

export function Schedule({ items }: { items: NonNullable<Invitation['schedule']> }) {
  if (items.length === 0) return null;
  return (
    <Card className="reveal">
      <h2 className="font-display mb-4 text-center text-2xl font-extrabold text-accent">
        Lịch trình ngày lễ
      </h2>
      <ol className="space-y-2.5">
        {items.map((item, index) => (
          <li
            key={`${item.time}-${index}`}
            className="flex items-center gap-4 rounded-full border-[3px] border-[var(--color-blush-pink)] bg-card px-4 py-3"
          >
            <span className="font-display w-14 text-lg font-extrabold text-accent tabular-nums">
              {item.time}
            </span>
            <span className="font-bold">{item.title}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
