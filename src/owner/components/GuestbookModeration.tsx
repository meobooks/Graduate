import { useState } from 'react';
import { useModerateGuestbook, useOwnerGuestbook } from '../../features/guestbook/queries.ts';
import { canApproveMessage, canHideMessage } from '../../features/guestbook/rules.ts';
import {
  statusLabels as guestbookStatusLabels,
  type GuestbookMessage,
} from '../../features/guestbook/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

type Filter = 'pending' | 'approved' | 'hidden' | 'all';

const filterOrder: Filter[] = ['pending', 'approved', 'hidden', 'all'];
const filterLabels: Record<Filter, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  hidden: 'Đang ẩn',
  all: 'Tất cả',
};

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'medium',
});

const actionButton = 'rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-60';

interface GuestbookModerationProps {
  invitationId: string;
  /** Prototype only: makes the mock moderation fail so the error state can be previewed. */
  simulateError?: boolean;
}

export function GuestbookModeration({
  invitationId,
  simulateError = false,
}: GuestbookModerationProps) {
  const query = useOwnerGuestbook(invitationId);
  const moderate = useModerateGuestbook(invitationId);
  const [filter, setFilter] = useState<Filter>('pending');
  const [notice, setNotice] = useState<string | null>(null);

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError />;

  const messages = query.data;
  const countOf = (value: Filter) =>
    value === 'all' ? messages.length : messages.filter((m) => m.status === value).length;
  const shown = filter === 'all' ? messages : messages.filter((m) => m.status === filter);

  async function moderateMessage(message: GuestbookMessage, action: 'approve' | 'hide') {
    setNotice(null);
    try {
      await moderate.mutateAsync({ id: message.id, action, fail: simulateError });
      setNotice(
        action === 'approve'
          ? `Đã duyệt lời chúc của ${message.authorName}. Khách mời có thể thấy lời chúc này.`
          : `Đã ẩn lời chúc của ${message.authorName}. Khách mời không còn thấy lời chúc này.`,
      );
    } catch {
      // The error is shown from moderate.isError. The list is refreshed either way.
    }
  }

  return (
    <section aria-labelledby="owner-guestbook-heading" className="space-y-4">
      <div className="space-y-1">
        <h2 id="owner-guestbook-heading" className="font-display text-xl font-bold text-accent">
          Quản lý lời chúc
        </h2>
        <p className="text-sm text-muted">
          Duyệt lời chúc để khách mời thấy. Ẩn lời chúc đã duyệt khi cần.
        </p>
      </div>

      <div role="group" aria-label="Lọc lời chúc theo trạng thái" className="flex flex-wrap gap-2">
        {filterOrder.map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted aria-pressed:bg-accent-soft aria-pressed:text-accent"
          >
            {filterLabels[value]} ({countOf(value)})
          </button>
        ))}
      </div>

      <div className="space-y-2 text-sm">
        {moderate.isPending && (
          <p role="status" className="text-muted">
            Đang cập nhật lời chúc…
          </p>
        )}
        {moderate.isError && (
          <p role="alert" className="text-accent">
            Chưa cập nhật được lời chúc. Vui lòng thử lại.
          </p>
        )}
        {!moderate.isPending && !moderate.isError && notice && (
          <p role="status" className="text-muted">
            {notice}
          </p>
        )}
      </div>

      {messages.length === 0 ? (
        <Card className="text-center text-muted">
          <p>Chưa có lời chúc nào.</p>
        </Card>
      ) : shown.length === 0 ? (
        <Card className="text-center text-muted">
          <p>Không có lời chúc nào ở trạng thái này.</p>
        </Card>
      ) : (
        <ul aria-label="Danh sách lời chúc" className="space-y-3">
          {shown.map((message) => (
            <li
              key={message.id}
              className="rounded-token border border-line bg-card p-4 shadow-token"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{message.authorName}</p>
                <span className="rounded-full bg-accent-soft px-3 py-1 text-xs font-semibold text-accent">
                  {guestbookStatusLabels[message.status]}
                </span>
              </div>
              <p className="mt-2 break-words whitespace-pre-line">{message.body}</p>
              <p className="mt-2 text-xs text-muted">
                {dateFormat.format(new Date(message.createdAt))}
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {canApproveMessage(message) && (
                  <button
                    type="button"
                    disabled={moderate.isPending}
                    aria-label={`Duyệt lời chúc của ${message.authorName}`}
                    onClick={() => void moderateMessage(message, 'approve')}
                    className={`${actionButton} bg-accent text-white`}
                  >
                    Duyệt
                  </button>
                )}
                {canHideMessage(message) && (
                  <button
                    type="button"
                    disabled={moderate.isPending}
                    aria-label={`Ẩn lời chúc của ${message.authorName}`}
                    onClick={() => void moderateMessage(message, 'hide')}
                    className={`${actionButton} border border-line bg-white text-accent`}
                  >
                    Ẩn
                  </button>
                )}
                {message.status === 'hidden' && (
                  <p className="text-xs text-muted">
                    Khôi phục lời chúc đã ẩn: chưa có quy tắc được xác nhận, nên chưa có thao tác
                    này.
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
