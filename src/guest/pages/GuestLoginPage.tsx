import { Link } from 'react-router';
import { Card } from '../../shared/components/Card.tsx';

const field = 'mt-1 w-full rounded-full border border-line bg-white px-4 py-3';

export function GuestLoginPage() {
  return (
    <>
      <Card className="taped">
        <h1 className="font-display text-center text-title font-bold text-accent">
          Đăng nhập khách mời
        </h1>
        <p id="login-note" className="mt-2 text-center text-sm text-muted">
          Bản xem trước: chức năng đăng nhập chưa hoạt động.
        </p>
        <form aria-describedby="login-note" onSubmit={(event) => event.preventDefault()}>
          {/* Disabled so nobody types a real password into a page with no authentication. */}
          <fieldset disabled className="mt-5 space-y-4 opacity-60">
            <label className="block font-semibold">
              Tên đăng nhập
              <input name="name" autoComplete="username" className={field} />
            </label>
            <label className="block font-semibold">
              Mật khẩu
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                className={field}
              />
            </label>
            <button
              type="submit"
              className="w-full rounded-full bg-accent px-4 py-3 font-bold text-white"
            >
              Đăng nhập
            </button>
          </fieldset>
        </form>
      </Card>
      <p className="text-center">
        <Link to=".." relative="path" className="font-semibold text-accent underline">
          Quay lại thiệp mời
        </Link>
      </p>
    </>
  );
}
