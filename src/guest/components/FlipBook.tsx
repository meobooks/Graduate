import { useRef, useState, type ReactNode } from 'react';

const interactive = 'textarea,input,button,a,label';

/** A page-turning book. Only the open page is reachable by keyboard or screen reader. */
export function FlipBook({ pages, label }: { pages: ReactNode[]; label: string }) {
  const [current, setCurrent] = useState(0);
  const startX = useRef<number | null>(null);
  const last = pages.length - 1;
  const go = (step: number) => setCurrent((value) => Math.min(last, Math.max(0, value + step)));

  return (
    <div role="group" aria-roledescription="sổ lật" aria-label={label}>
      <div
        className="flipbook"
        onPointerDown={(event) => {
          const target = event.target as HTMLElement;
          startX.current = target.closest(interactive) ? null : event.clientX;
        }}
        onPointerUp={(event) => {
          if (startX.current === null) return;
          const moved = event.clientX - startX.current;
          startX.current = null;
          if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
        }}
      >
        {pages.map((page, index) => (
          <div
            key={index}
            className="flip-page"
            data-flipped={index < current}
            inert={index !== current}
            style={{ zIndex: pages.length - index }}
          >
            {page}
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-center gap-6">
        <button
          type="button"
          aria-label="Trang trước"
          disabled={current === 0}
          onClick={() => go(-1)}
          className="size-11 rounded-full border-[3px] border-[var(--color-blush-pink)] bg-card text-xl text-accent disabled:opacity-40"
        >
          ‹
        </button>
        <span aria-live="polite" className="min-w-16 text-sm font-extrabold">
          {current + 1} / {pages.length}
        </span>
        <button
          type="button"
          aria-label="Trang sau"
          disabled={current === last}
          onClick={() => go(1)}
          className="size-11 rounded-full border-[3px] border-[var(--color-blush-pink)] bg-card text-xl text-accent disabled:opacity-40"
        >
          ›
        </button>
      </div>
    </div>
  );
}
