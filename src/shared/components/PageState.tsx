export function Loading() {
  return (
    <p role="status" className="p-6 text-center text-muted">
      Đang tải…
    </p>
  );
}

export function LoadError() {
  return (
    <p role="alert" className="p-6 text-center text-muted">
      Không tải được dữ liệu.
    </p>
  );
}
