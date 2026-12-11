import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { Artwork } from './Artwork.tsx';
import { coverflowSlots, IMAGE_ADVANCE_MS, nextIndex, prevIndex } from './carousel.ts';
import { loadProgress, saveProgress, startIndex } from './progress.ts';
import type { Album, AlbumMedia } from './schema.ts';

const VIDEO_TICK_MS = 250;
const SWIPE_PX = 48;

const controlButton =
  'rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-accent shadow-token disabled:opacity-50';

/** Side cards are smaller, faded and turned slightly, and sit behind the centre card. */
const layouts = {
  left: { x: -62, scale: 0.78, rotate: -7, opacity: 0.6, z: 10 },
  center: { x: 0, scale: 1, rotate: 0, opacity: 1, z: 30 },
  right: { x: 62, scale: 0.78, rotate: 7, opacity: 0.6, z: 10 },
} as const;

export function AlbumViewer({ album }: { album: Album }) {
  const media = album.media;
  const count = media.length;

  // Progress is read once on mount. It is saved again whenever the centre item or auto-advance changes.
  const [saved] = useState(() => loadProgress(album.invitationId));
  const [index, setIndex] = useState(() => startIndex(media, saved));
  const [autoAdvance, setAutoAdvance] = useState(saved?.autoAdvance ?? false);
  const [videoMs, setVideoMsState] = useState(saved?.videoMs ?? 0);
  const [playing, setPlaying] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);

  const dragStartX = useRef<number | null>(null);
  const dragged = useRef(false);
  // Mirrors videoMs so the playback timer and the progress save read the latest value without re-renders.
  const videoMsRef = useRef(saved?.videoMs ?? 0);
  const setVideoMs = useCallback((ms: number) => {
    videoMsRef.current = ms;
    setVideoMsState(ms);
  }, []);
  const fullscreenCloseRef = useRef<HTMLButtonElement>(null);

  const current: AlbumMedia | undefined = media[index];
  const kind = current?.kind;
  const slots = coverflowSlots(index, count);

  const goTo = useCallback(
    (next: number) => {
      setIndex(next);
      setVideoMs(0);
      setPlaying(true);
    },
    [setVideoMs],
  );

  const advance = useCallback(() => {
    setIndex((i) => nextIndex(i, count));
    setVideoMs(0);
    setPlaying(true);
  }, [count, setVideoMs]);
  const goNext = useCallback(() => goTo(nextIndex(index, count)), [goTo, index, count]);
  const goPrev = useCallback(() => goTo(prevIndex(index, count)), [goTo, index, count]);

  // Save the centre item, auto-advance preference and video position.
  useEffect(() => {
    if (!current) return;
    saveProgress(album.invitationId, {
      currentId: current.id,
      currentSortOrder: current.sortOrder,
      autoAdvance,
      videoMs: videoMsRef.current,
    });
  }, [album.invitationId, current, autoAdvance, playing]);

  // Images advance after 7 seconds when auto-advance is on (PRODUCT_SPEC 9.1).
  useEffect(() => {
    if (!autoAdvance || kind !== 'image' || count < 2) return;
    const timer = window.setTimeout(advance, IMAGE_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [autoAdvance, kind, index, count, advance]);

  // Mock video playback. The real video element is not part of the prototype. The timer ends the
  // video once: it advances when auto-advance is on, and otherwise it stops at the end.
  const durationMs = (current?.durationSeconds ?? 0) * 1000;
  useEffect(() => {
    if (kind !== 'video' || !playing || durationMs === 0) return;
    const timer = window.setInterval(() => {
      const next = Math.min(videoMsRef.current + VIDEO_TICK_MS, durationMs);
      setVideoMs(next);
      if (next >= durationMs) {
        window.clearInterval(timer);
        if (autoAdvance && count > 1) advance();
        else setPlaying(false);
      }
    }, VIDEO_TICK_MS);
    return () => window.clearInterval(timer);
  }, [kind, playing, durationMs, autoAdvance, count, advance, setVideoMs]);

  // Keep focus inside the fullscreen view and let Escape close it.
  useEffect(() => {
    if (fullscreen) fullscreenCloseRef.current?.focus();
  }, [fullscreen]);

  const videoEnded = kind === 'video' && durationMs > 0 && videoMs >= durationMs;

  function togglePlay() {
    if (videoEnded) {
      setVideoMs(0);
      setPlaying(true);
    } else {
      setPlaying((value) => !value);
    }
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    dragStartX.current = event.clientX;
    dragged.current = false;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    if (dragStartX.current === null) return;
    const dx = event.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) >= SWIPE_PX) {
      dragged.current = true;
      if (dx < 0) goNext();
      else goPrev();
    }
  }

  function onStageKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight') goNext();
    if (event.key === 'ArrowLeft') goPrev();
  }

  function openFullscreen() {
    if (dragged.current) {
      dragged.current = false;
      return;
    }
    setFullscreen(true);
  }

  if (!current) return null;

  const cards: { role: 'left' | 'center' | 'right'; index: number | null }[] = [
    { role: 'left', index: slots.left },
    { role: 'center', index: slots.center },
    { role: 'right', index: slots.right },
  ];

  return (
    <section aria-labelledby="album-heading" className="space-y-5">
      <header className="space-y-1 text-center">
        <h1 id="album-heading" className="font-display text-2xl font-bold text-accent">
          {album.title}
        </h1>
        <p className="text-sm text-muted">{album.introduction}</p>
      </header>

      <div
        role="region"
        aria-roledescription="carousel"
        aria-label="Album kỷ niệm"
        tabIndex={0}
        onKeyDown={onStageKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (dragStartX.current = null)}
        className="relative h-[25rem] touch-pan-y overflow-hidden rounded-token focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {cards.map(({ role, index: itemIndex }) => {
          if (itemIndex === null) return null;
          const item = media[itemIndex];
          if (!item) return null;
          const layout = layouts[role];
          const isCentre = role === 'center';
          return (
            <div
              key={item.id}
              className="absolute top-1/2 left-1/2 w-56 transition-transform duration-500 ease-out motion-reduce:transition-none"
              style={{
                zIndex: layout.z,
                opacity: layout.opacity,
                transform: `translate(-50%, -50%) translateX(${layout.x}%) rotate(${layout.rotate}deg) scale(${layout.scale})`,
              }}
            >
              <figure className="rounded-token bg-card p-3 pb-4 shadow-token">
                <div className="relative aspect-[4/5] overflow-hidden rounded-md">
                  <Artwork media={item} />
                  {isCentre ? (
                    <button
                      type="button"
                      onClick={openFullscreen}
                      aria-label={`Mở toàn màn hình: ${item.title}`}
                      className="absolute inset-0 cursor-zoom-in"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => goTo(itemIndex)}
                      aria-label={`Chuyển đến: ${item.title}`}
                      className="absolute inset-0"
                    />
                  )}
                  {isCentre && item.kind === 'video' && (
                    <span className="pointer-events-none absolute top-2 left-2 rounded-full bg-deep-brown/70 px-2 py-0.5 text-xs text-white">
                      Video · tắt tiếng
                    </span>
                  )}
                </div>
                <figcaption className="mt-3 text-center">
                  <span className="font-display block font-bold">{item.title}</span>
                  <span className="block text-xs text-muted">{item.caption}</span>
                </figcaption>
                {isCentre && item.kind === 'video' && (
                  <div className="mt-3 space-y-2">
                    <div
                      role="progressbar"
                      aria-label="Tiến độ video (mẫu)"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round((videoMs / durationMs) * 100)}
                      className="h-1.5 overflow-hidden rounded-full bg-baby-pink"
                    >
                      <div
                        className="h-full bg-accent transition-[width] duration-200 motion-reduce:transition-none"
                        style={{ width: `${(videoMs / durationMs) * 100}%` }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={togglePlay}
                      className={`${controlButton} mx-auto block`}
                    >
                      {videoEnded ? 'Phát lại' : playing ? 'Tạm dừng' : 'Phát'}
                    </button>
                  </div>
                )}
              </figure>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={goPrev} className={controlButton}>
          Ảnh trước
        </button>
        <p aria-live="polite" className="font-display text-sm font-bold text-muted">
          {index + 1} / {count}
        </p>
        <button type="button" onClick={goNext} className={controlButton}>
          Ảnh sau
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={autoAdvance}
          onClick={() => setAutoAdvance((value) => !value)}
          className={controlButton}
        >
          Tự động chuyển: {autoAdvance ? 'Bật' : 'Tắt'}
        </button>
        <p className="text-xs text-muted">Ảnh chuyển sau 7 giây. Video chuyển khi kết thúc.</p>
      </div>

      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Xem toàn màn hình: ${current.title}`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setFullscreen(false);
            if (event.key === 'ArrowRight') goNext();
            if (event.key === 'ArrowLeft') goPrev();
          }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-deep-brown/90 p-6"
        >
          <div className="w-full max-w-sm overflow-hidden rounded-token bg-card p-3 shadow-token">
            <div className="aspect-[4/5] overflow-hidden rounded-md">
              <Artwork media={current} />
            </div>
            <p className="font-display mt-3 text-center font-bold">{current.title}</p>
            <p className="text-center text-xs text-muted">{current.caption}</p>
          </div>
          <div className="flex items-center gap-3">
            <button type="button" onClick={goPrev} className={controlButton}>
              Trước
            </button>
            <p className="text-sm font-bold text-white">
              {index + 1} / {count}
            </p>
            <button type="button" onClick={goNext} className={controlButton}>
              Sau
            </button>
          </div>
          <button
            ref={fullscreenCloseRef}
            type="button"
            onClick={() => setFullscreen(false)}
            className={controlButton}
          >
            Đóng
          </button>
        </div>
      )}
    </section>
  );
}
