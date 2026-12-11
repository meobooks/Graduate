import type { ApprovedMemory } from './schema.ts';

// Presentation placeholder. The product spec says Shared Memories is a flip-book whose pages
// can hold several images, but how submissions map to pages is an OPEN QUESTION (ADR-OQ-09).
// So this shows each Approved submission as one scrapbook card, in the given order, with no
// paging or flipping. There is deliberately no download control, and no sender or date.
export function MemoryBook({ items }: { items: ApprovedMemory[] }) {
  if (items.length === 0) {
    return (
      <p role="status" className="py-8 text-center text-muted">
        Chưa có kỷ niệm nào được duyệt.
      </p>
    );
  }
  return (
    // The Guest layout is a narrow phone column; the book widens past it on larger screens.
    <ul
      aria-label="Kỷ niệm đã duyệt"
      className="relative left-1/2 grid items-start w-[min(64rem,calc(100vw-2rem))] -translate-x-1/2 gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {items.map((memory, index) => (
        <li
          key={memory.id}
          className="taped rounded-token border-(length:--border-width) border-line bg-card p-3 shadow-token"
          style={{ rotate: `${index % 2 === 0 ? -1 : 1}deg` }}
        >
          <div className="grid grid-cols-2 gap-2">
            {memory.images.map((photo) => (
              <img
                key={photo.id}
                src={photo.src}
                alt={photo.alt}
                draggable={false}
                className={`aspect-[4/3] w-full rounded-lg object-cover ${
                  memory.images.length === 1 ? 'col-span-2' : ''
                }`}
              />
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}
