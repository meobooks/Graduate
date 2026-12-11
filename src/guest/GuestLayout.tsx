import { Outlet } from 'react-router';

export function GuestLayout() {
  return (
    <div data-theme="guest" className="guest-backdrop min-h-dvh text-ink">
      <main className="mx-auto max-w-md space-y-8 px-4 py-10">
        <Outlet />
      </main>
    </div>
  );
}
