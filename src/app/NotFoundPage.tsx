import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main data-theme="guest" className="min-h-dvh bg-surface px-4 py-16 text-center text-ink">
      <h1 className="font-display text-title font-bold">Không tìm thấy trang</h1>
      <Link to="/" className="mt-4 inline-block font-semibold text-accent underline">
        Về trang chủ
      </Link>
    </main>
  );
}
