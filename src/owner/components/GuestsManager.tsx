import { useState, type FormEvent } from 'react';
import { useCreateGuest, useGuests } from '../../features/guests/queries.ts';
import { GuestError } from '../../features/guests/mockData.ts';
import { GUEST_NAME_MAX, GUEST_PASSWORD_MAX } from '../../features/guests/schema.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';

const field = 'mt-1 w-full rounded-full border border-line bg-white px-4 py-3';

const errorText: Record<string, string> = {
  invalid: 'Vui lòng nhập tên và mật khẩu hợp lệ.',
  duplicate: 'Đã có khách mời cùng tên và mật khẩu này. Hãy đặt mật khẩu khác.',
  network: 'Chưa tạo được khách mời. Vui lòng thử lại.',
};

interface GuestsManagerProps {
  invitationId: string;
  /** Prototype only: makes the mock create call fail so the error state can be previewed. */
  simulateError?: boolean;
}

export function GuestsManager({ invitationId, simulateError = false }: GuestsManagerProps) {
  const query = useGuests(invitationId);
  const create = useCreateGuest(invitationId);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (query.isPending) return <Loading />;
  if (query.isError) return <LoadError />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get('name') ?? '');
    const password = String(values.get('password') ?? '');
    setMessage(null);
    setError(null);
    try {
      const created = await create.mutateAsync({ name, password, fail: simulateError });
      form.reset();
      setMessage(`Đã tạo khách mời ${created.name}. Gửi tên và mật khẩu cho khách qua kênh riêng.`);
    } catch (caught) {
      const code = caught instanceof GuestError ? caught.code : 'network';
      setError(errorText[code] ?? errorText.network ?? null);
    }
  }

  return (
    <section aria-labelledby="guests-heading" className="space-y-4">
      <div>
        <h2 id="guests-heading" className="font-display text-xl font-bold text-accent">
          Khách mời
        </h2>
        <p className="text-sm text-muted">
          Đặt tên và mật khẩu riêng cho từng khách. Mật khẩu chỉ hiển thị một lần ở đây và không xem
          lại được. Dữ liệu này là bản mẫu.
        </p>
      </div>

      <Card>
        <form noValidate onSubmit={handleSubmit} className="space-y-4">
          <label className="block font-semibold">
            Tên khách mời
            <input
              name="name"
              maxLength={GUEST_NAME_MAX}
              autoComplete="off"
              className={field}
              aria-describedby={error ? 'guest-form-error' : undefined}
            />
          </label>
          <label className="block font-semibold">
            Mật khẩu
            <input
              name="password"
              type="password"
              maxLength={GUEST_PASSWORD_MAX}
              autoComplete="new-password"
              className={field}
              aria-describedby={error ? 'guest-form-error' : undefined}
            />
          </label>
          {error && (
            <p id="guest-form-error" role="alert" className="text-sm text-accent">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-muted">
              {message}
            </p>
          )}
          <button
            type="submit"
            disabled={create.isPending}
            className="rounded-full bg-accent px-6 py-3 font-bold text-white disabled:opacity-60"
          >
            {create.isPending ? 'Đang tạo…' : 'Tạo khách mời'}
          </button>
        </form>
      </Card>

      {query.data.length === 0 ? (
        <p className="text-muted">Chưa có khách mời nào.</p>
      ) : (
        <ul aria-label="Danh sách khách mời" className="space-y-3">
          {query.data.map((guest) => (
            <li key={guest.id}>
              <Card>
                <p className="font-semibold break-words">{guest.name}</p>
                <p className="text-sm text-muted">Đang hoạt động</p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
