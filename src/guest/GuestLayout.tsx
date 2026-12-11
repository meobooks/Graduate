import { Outlet } from 'react-router';

export function GuestLayout() {
  return (
    <div data-theme="guest" className="guest-backdrop min-h-dvh text-ink">
      <main className="mx-auto max-w-md space-y-stack px-page-x py-page-y">
        <Outlet />
      </main>
    </div>
  );
}
