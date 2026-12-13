import { useRef, useState } from 'react';

const count = 6;

// Offsets from the centre: 0 centre, 1 right, count-1 left. Everything else is tucked away.
function placement(offset: number) {
  if (offset === 0) return { transform: 'translateX(0) rotate(0) scale(1)', zIndex: 3, opacity: 1 };
  if (offset === 1) {
    return { transform: 'translateX(105px) rotate(9deg) scale(0.74)', zIndex: 2, opacity: 0.7 };
  }
  if (offset === count - 1) {
    return { transform: 'translateX(-105px) rotate(-9deg) scale(0.74)', zIndex: 2, opacity: 0.7 };
  }
  return { transform: 'translateX(0) scale(0.6)', zIndex: 1, opacity: 0 };
}

/** Three-at-a-time coverflow with placeholder photos. Prototype: no real media. */
export function AlbumPreview() {
  const [index, setIndex] = useState(0);
  const startX = useRef<number | null>(null);
  const go = (step: number) => setIndex((value) => (value + step + count) % count);

  return (
    <section className="reveal text-center">
      <h2 className="font-display text-2xl font-extrabold text-accent">Album ngày xanh</h2>
      <p className="mt-1 text-sm text-muted">Vuốt ngang để xem ảnh</p>
      <div
        className="relative mx-auto mt-4 h-[272px] w-[min(340px,100%)] cursor-grab touch-pan-y select-none"
        onPointerDown={(event) => (startX.current = event.clientX)}
        onPointerUp={(event) => {
          if (startX.current === null) return;
          const moved = event.clientX - startX.current;
          startX.current = null;
          if (Math.abs(moved) > 30) go(moved < 0 ? 1 : -1);
        }}
      >
        {Array.from({ length: count }, (_, i) => (
          <div
            key={i}
            aria-hidden={i !== index}
            className="absolute top-0 left-[calc(50%-100px)] h-[270px] w-[200px] rounded-2xl bg-card p-2.5 pb-8 shadow-token transition-[transform,opacity] duration-700 ease-out motion-reduce:transition-none"
            style={placement((i - index + count) % count)}
          >
            <div className="flex h-full items-center justify-center bg-accent-soft text-sm text-muted">
              Ảnh {i + 1} (mẫu)
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Ảnh trước"
          onClick={() => go(-1)}
          className="size-11 rounded-full border-[3px] border-[var(--color-blush-pink)] bg-card text-xl text-accent"
        >
          ‹
        </button>
        <span aria-live="polite" className="min-w-16 text-sm font-extrabold">
          {index + 1} / {count}
        </span>
        <button
          type="button"
          aria-label="Ảnh sau"
          onClick={() => go(1)}
          className="size-11 rounded-full border-[3px] border-[var(--color-blush-pink)] bg-card text-xl text-accent"
        >
          ›
        </button>
      </div>
    </section>
  );
}
