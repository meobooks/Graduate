export function RouteErrorPage() {
  return (
    <main data-theme="guest" className="min-h-dvh bg-surface px-page-x py-16 text-center text-ink">
      <h1 className="font-display text-title font-bold">Đã xảy ra lỗi</h1>
      <p className="mt-2 text-muted">Không tải được trang này.</p>
      {/* A reload also recovers from page chunks that a newer deployment has replaced. */}
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="mt-4 rounded-full bg-accent px-5 py-3 font-bold text-white"
      >
        Tải lại trang
      </button>
    </main>
  );
}
