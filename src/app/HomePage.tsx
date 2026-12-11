import { Link } from 'react-router';
import { Card } from '../shared/components/Card.tsx';

const links = [
  { to: '/owner', label: 'Bảng điều khiển chủ thiệp' },
  { to: '/i/demo', label: 'Thiệp mời dành cho khách' },
  { to: '/i/demo/login', label: 'Đăng nhập khách mời' },
];

export function HomePage() {
  return (
    <main data-theme="guest" className="guest-backdrop min-h-dvh px-4 py-10 text-ink">
      <Card className="mx-auto max-w-sm text-center">
        <h1 className="font-display text-title font-bold text-accent">GRADUATE</h1>
        <p className="mt-2 text-muted">Bản dựng nền tảng, chỉ dùng dữ liệu mẫu.</p>
        <ul className="mt-5 space-y-3">
          {links.map((link) => (
            <li key={link.to}>
              <Link
                to={link.to}
                className="block rounded-full bg-accent-soft px-4 py-3 font-semibold text-accent"
              >
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </main>
  );
}
