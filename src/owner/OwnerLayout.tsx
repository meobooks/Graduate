import { Link, NavLink, Outlet } from 'react-router';
import { cx } from '../shared/utils/cx.ts';

const navigation = [
  { to: '/owner', label: 'Tổng quan', end: true },
  { to: '/owner/invitations', label: 'Thiệp mời', end: false },
];

export function OwnerLayout() {
  return (
    <div data-theme="owner" className="min-h-dvh bg-surface text-ink">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="font-display text-lg font-bold text-accent">
            GRADUATE
          </Link>
          <nav aria-label="Chủ thiệp" className="flex gap-1">
            {navigation.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cx(
                    'rounded-full px-3 py-2 text-sm font-semibold',
                    isActive ? 'bg-accent-soft text-accent' : 'text-muted',
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-stack px-page-x py-page-y">
        <Outlet />
      </main>
    </div>
  );
}
