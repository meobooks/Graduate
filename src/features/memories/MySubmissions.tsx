import { canWithdraw } from './rules.ts';
import { submissionStatusLabels, type MySubmission } from './schema.ts';

type Props = {
  items: MySubmission[];
  onWithdraw: (id: string) => void;
  withdrawing: boolean;
  error: boolean;
};

export function MySubmissions({ items, onWithdraw, withdrawing, error }: Props) {
  if (items.length === 0) {
    return <p className="text-muted">Bạn chưa gửi ảnh nào.</p>;
  }
  return (
    <>
      {error && (
        <p role="alert" className="mb-2 text-accent">
          Không rút lại được. Hãy thử lại.
        </p>
      )}
      <ul aria-label="Ảnh bạn đã gửi" className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-token border-(length:--border-width) border-line bg-card p-3"
          >
            <span>
              {item.imageCount} ảnh
              <span className="ml-2 rounded-full bg-accent-soft px-3 py-1 text-sm text-accent">
                {submissionStatusLabels[item.status]}
              </span>
            </span>
            {canWithdraw(item) && (
              <button
                type="button"
                disabled={withdrawing}
                onClick={() => onWithdraw(item.id)}
                className="rounded-full border-(length:--border-width) border-line px-3 py-1 text-sm font-semibold text-accent disabled:opacity-40"
              >
                Rút lại
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
