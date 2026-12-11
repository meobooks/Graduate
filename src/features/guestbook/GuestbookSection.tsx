import { useState, type FormEvent } from 'react';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { useGuestbook, useSaveGuestbook, type GuestbookAction } from './queries.ts';
import { canDeleteMessage, canEditMessage, checkBody } from './rules.ts';
import { GUESTBOOK_MAX_LENGTH, type GuestbookMessage } from './schema.ts';

const primaryButton =
  'rounded-full bg-accent px-5 py-3 font-semibold text-white disabled:opacity-60';
const secondaryButton =
  'rounded-full border border-line bg-white px-5 py-3 font-semibold text-accent disabled:opacity-60';

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  dateStyle: 'medium',
});

interface GuestbookSectionProps {
  invitationId: string;
  /** Prototype only: makes the mock save fail so the error state can be previewed. */
  simulateError?: boolean;
}

export function GuestbookSection({ invitationId, simulateError = false }: GuestbookSectionProps) {
  const query = useGuestbook(invitationId);
  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError />;

  const { approved, own } = query.data;
  return (
    <section aria-labelledby="guestbook-heading" className="space-y-4">
      <h2 id="guestbook-heading" className="font-display text-center text-xl font-bold text-accent">
        Lời chúc
      </h2>
      <ApprovedList messages={approved} />
      <OwnPanel invitationId={invitationId} own={own} simulateError={simulateError} />
    </section>
  );
}

function ApprovedList({ messages }: { messages: GuestbookMessage[] }) {
  if (messages.length === 0) {
    return (
      <Card className="text-center text-muted">
        <p>Chưa có lời chúc nào được duyệt.</p>
      </Card>
    );
  }
  return (
    <ul aria-label="Lời chúc đã duyệt" className="space-y-3">
      {messages.map((message) => (
        <li key={message.id} className="rounded-token border border-line bg-card p-4 shadow-token">
          <p className="text-sm font-semibold text-accent">{message.authorName}</p>
          <p className="mt-1 break-words whitespace-pre-line">{message.body}</p>
          <p className="mt-2 text-xs text-muted">
            {dateFormat.format(new Date(message.createdAt))}
          </p>
        </li>
      ))}
    </ul>
  );
}

function OwnPanel({
  invitationId,
  own,
  simulateError,
}: {
  invitationId: string;
  own: GuestbookMessage | null;
  simulateError: boolean;
}) {
  const save = useSaveGuestbook(invitationId);
  const [draft, setDraft] = useState(own?.body ?? '');
  const [notice, setNotice] = useState<string | null>(null);

  if (own?.status === 'approved') {
    return (
      <Card className="text-center text-muted">
        <p>Lời chúc của bạn đã được duyệt nên không thể chỉnh sửa hoặc xóa.</p>
      </Card>
    );
  }
  if (own?.status === 'hidden') {
    return (
      <Card className="text-center text-muted">
        <p>Lời chúc của bạn đang bị ẩn. Bạn chưa thể gửi lời chúc mới.</p>
      </Card>
    );
  }

  // Only a Pending message is editable or deletable (spec section 8).
  const pending = own && canEditMessage(own) ? own : null;
  const check = checkBody(draft);
  const unchanged = pending !== null && check.ok && check.body === pending.body;
  const canSave = check.ok && !save.isPending && !unchanged;

  async function run(action: GuestbookAction) {
    setNotice(null);
    try {
      await save.mutateAsync({ ...action, fail: simulateError });
      if (action.type === 'create') setNotice('Đã gửi lời chúc. Lời chúc đang chờ duyệt.');
      if (action.type === 'update') setNotice('Đã lưu chỉnh sửa.');
      if (action.type === 'delete') {
        setDraft('');
        setNotice('Đã xóa lời chúc. Bạn có thể gửi lời chúc mới.');
      }
    } catch {
      // The error is shown from save.isError. The draft stays, so the Guest can retry.
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    if (pending) void run({ type: 'update', id: pending.id, body: draft });
    else void run({ type: 'create', body: draft });
  }

  return (
    <Card className="space-y-3">
      <h3 className="font-semibold text-accent">
        {pending ? 'Chỉnh sửa lời chúc của bạn' : 'Viết lời chúc'}
      </h3>
      {pending && (
        <p className="text-sm text-muted">
          Lời chúc đang chờ duyệt. Bạn có thể chỉnh sửa hoặc xóa trước khi được duyệt.
        </p>
      )}

      <form onSubmit={handleSubmit} noValidate aria-busy={save.isPending}>
        <label className="block font-semibold">
          Lời chúc của bạn
          <textarea
            name="body"
            rows={5}
            value={draft}
            disabled={save.isPending}
            aria-describedby="guestbook-count"
            aria-invalid={!check.ok && check.error === 'too_long' ? true : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setNotice(null);
            }}
            className="mt-1 w-full rounded-token border border-line bg-white px-4 py-3"
          />
        </label>

        <p
          id="guestbook-count"
          className={`mt-1 text-right text-sm ${check.length > GUESTBOOK_MAX_LENGTH ? 'text-accent' : 'text-muted'}`}
        >
          {check.length} / {GUESTBOOK_MAX_LENGTH}
        </p>
        {!check.ok && check.error === 'too_long' && (
          <p className="text-sm text-accent">Lời chúc tối đa {GUESTBOOK_MAX_LENGTH} ký tự.</p>
        )}

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="submit" disabled={!canSave} className={primaryButton}>
            {save.isPending ? 'Đang lưu…' : pending ? 'Lưu chỉnh sửa' : 'Gửi lời chúc'}
          </button>
          {pending && (
            <button
              type="button"
              disabled={save.isPending}
              onClick={() => {
                if (pending && canDeleteMessage(pending))
                  void run({ type: 'delete', id: pending.id });
              }}
              className={secondaryButton}
            >
              Xóa lời chúc
            </button>
          )}
        </div>

        <div className="mt-3 space-y-2 text-center text-sm">
          {save.isPending && (
            <p role="status" className="text-muted">
              Đang lưu lời chúc…
            </p>
          )}
          {save.isError && (
            <p role="alert" className="text-accent">
              Chưa lưu được lời chúc. Vui lòng thử lại.
            </p>
          )}
          {!save.isPending && !save.isError && notice && (
            <p role="status" className="text-muted">
              {notice}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
