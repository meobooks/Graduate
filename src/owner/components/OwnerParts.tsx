import { Link } from 'react-router';
import {
  statusLabels,
  type Invitation,
  type InvitationStatus,
} from '../../features/invitations/schema.ts';
import { cx } from '../../shared/utils/cx.ts';

export const primaryButton =
  'inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 font-semibold text-white disabled:opacity-60';

export const secondaryButton =
  'inline-flex items-center justify-center rounded-full border border-line bg-card px-4 py-2 font-semibold text-accent';

const badgeStyles: Record<InvitationStatus, string> = {
  draft: 'border border-line bg-card text-muted',
  published: 'bg-accent-soft text-accent',
  keepsake: 'border border-line bg-[var(--color-cream)] text-ink',
  closed: 'border border-line bg-surface text-muted',
};

export function StatusBadge({ status }: { status: InvitationStatus }) {
  return (
    <span
      className={cx(
        'inline-block rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap',
        badgeStyles[status],
      )}
    >
      {statusLabels[status]}
    </span>
  );
}

/** Says plainly that the Owner area shows mock data only. */
export function MockNotice() {
  return (
    <p
      role="note"
      className="rounded-token border border-dashed border-line bg-card px-4 py-2 text-sm text-muted"
    >
      Dữ liệu mẫu: chỉ phục vụ Prototype Preview, chưa kết nối máy chủ. Thay đổi chỉ lưu trong trình
      duyệt và mất khi tải lại trang.
    </p>
  );
}

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

/** Formats a stored YYYY-MM-DD string without shifting it by the viewer's timezone. */
export function formatDay(isoDay: string): string {
  const [year, month, day] = isoDay.split('-').map(Number);
  if (!year || !month || !day) return isoDay;
  return dateFormat.format(new Date(Date.UTC(year, month - 1, day)));
}

export function InvitationCard({ invitation }: { invitation: Invitation }) {
  return (
    <li className="rounded-token border border-line bg-card p-4 shadow-token">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            to={`/owner/invitations/${invitation.id}`}
            className="font-display block text-lg font-bold break-words hover:underline"
          >
            {invitation.title}
          </Link>
          <p className="mt-1 text-sm text-muted">
            Ngày tổ chức {formatDay(invitation.eventDate)} · {invitation.metrics.guests} khách mời
            (mẫu)
          </p>
        </div>
        <StatusBadge status={invitation.status} />
      </div>
      <div className="mt-3 text-right">
        <Link
          to={`/owner/invitations/${invitation.id}`}
          className="text-sm font-semibold text-accent underline"
        >
          Xem chi tiết
        </Link>
      </div>
    </li>
  );
}
