import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { useInvitation } from '../../features/invitations/queries.ts';
import { Card } from '../../shared/components/Card.tsx';
import { LoadError, Loading } from '../../shared/components/PageState.tsx';
import { guestViewFor } from '../access.ts';

const field = 'mt-1 w-full rounded-full border border-line bg-white px-4 py-3';

type FieldErrors = { name?: string; password?: string };

export function GuestLoginPage() {
  const { invitationRef } = useParams();
  const { data, isPending, isError } = useInvitation(invitationRef);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  if (isPending) return <Loading />;
  if (isError) return <LoadError />;
  if (!data) {
    return (
      <h1 className="font-display text-center text-2xl font-bold">Không tìm thấy thiệp mời</h1>
    );
  }

  const view = guestViewFor(data.status);

  // Mock interaction only. Nothing is checked, stored or sent, and no session is created.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const name = String(values.get('name') ?? '').trim();
    const password = String(values.get('password') ?? '');

    const next: FieldErrors = {};
    if (!name) next.name = 'Vui lòng nhập tên đăng nhập.';
    if (!password) next.password = 'Vui lòng nhập mật khẩu.';
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setMessage(null);
      return;
    }

    form.reset();
    setMessage(
      'Đây là tương tác mẫu. Chưa có tài khoản nào được kiểm tra và chưa có phiên đăng nhập.',
    );
  }

  return (
    <>
      <Card className="taped">
        <h1 className="font-display text-center text-title font-bold text-accent">
          Bạn có thiệp mời
        </h1>
        {view.canLogin ? (
          <>
            <p id="login-note" className="mt-2 text-center text-sm text-muted">
              Nhập tên và mật khẩu mà chủ thiệp đã gửi cho bạn.
            </p>
            <form aria-describedby="login-note" noValidate onSubmit={handleSubmit}>
              <div className="mt-5 space-y-4">
                <label className="block font-semibold">
                  Tên đăng nhập
                  <input
                    name="name"
                    autoComplete="username"
                    className={field}
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? 'name-error' : undefined}
                  />
                </label>
                {errors.name && (
                  <p id="name-error" className="text-sm text-accent">
                    {errors.name}
                  </p>
                )}
                <label className="block font-semibold">
                  Mật khẩu
                  <input
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    className={field}
                    aria-invalid={errors.password ? true : undefined}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                  />
                </label>
                {errors.password && (
                  <p id="password-error" className="text-sm text-accent">
                    {errors.password}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full rounded-full bg-accent px-4 py-3 font-bold text-white"
                >
                  Mở thiệp
                </button>
              </div>
            </form>
            {message && (
              <p role="status" className="mt-4 text-center text-sm text-muted">
                {message}
              </p>
            )}
          </>
        ) : (
          <p role="note" className="mt-4 text-center text-muted">
            {view.notice}
          </p>
        )}
      </Card>
      {view.canLogin && (
        <p className="text-center text-sm text-muted">Chưa có tài khoản? Hãy nhắn chủ thiệp.</p>
      )}
      <p className="text-center">
        <Link to=".." relative="path" className="font-semibold text-accent underline">
          Quay lại thiệp mời
        </Link>
      </p>
    </>
  );
}
