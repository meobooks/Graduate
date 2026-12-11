export function Loading() {
  return (
    <p role="status" className="p-6 text-center text-muted">
      Đang tải…
    </p>
  );
}

export function LoadError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div role="alert" className="p-6 text-center text-muted">
      <p>Không tải được dữ liệu.</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-3 rounded-full bg-accent px-5 py-2 font-bold text-white"
        >
          Thử lại
        </button>
      )}
    </div>
  );
}
