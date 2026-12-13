import { useState } from 'react';
import type { Invitation } from '../../features/invitations/schema.ts';

const storageKey = (id: string) => `graduate:gate:${id}`;

function wasOpened(id: string) {
  try {
    return window.sessionStorage.getItem(storageKey(id)) === '1';
  } catch {
    return false;
  }
}

/** The "open the card" cover. Opening it once is remembered for the browser session. */
export function OpenGate({ invitation }: { invitation: Invitation }) {
  const [open, setOpen] = useState(() => wasOpened(invitation.id));

  const handleOpen = () => {
    setOpen(true);
    try {
      window.sessionStorage.setItem(storageKey(invitation.id), '1');
    } catch {
      // Private mode: the cover simply shows again next visit.
    }
  };

  return (
    <div className="gate" data-open={open} inert={open}>
      <div className="gate-inner mx-auto flex min-h-dvh max-w-md flex-col items-center justify-between px-8 py-16 text-center">
        <div>
          <p lang="ja" className="text-lg font-extrabold text-accent">
            卒業おめでとう
          </p>
          <p className="font-display mt-2 text-4xl leading-tight font-extrabold text-accent">
            Bạn có một
            <br />
            lá thiệp mời
          </p>
          {invitation.graduateName && (
            <p className="mt-3 text-muted">từ {invitation.graduateName}</p>
          )}
        </div>
        <figure className="flex flex-col items-center gap-2">
          {/* Placeholder: the Owner's photo, pointing at the card. Real photo upload is not built yet. */}
          <div
            role="img"
            aria-label="Ảnh chủ thiệp chỉ vào thiệp (mẫu)"
            className="font-hand flex h-40 w-32 items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-white/70 text-sm text-muted"
          >
            Ảnh của bạn (mẫu)
          </div>
          <svg
            aria-hidden="true"
            width="44"
            height="40"
            viewBox="0 0 44 40"
            className="text-accent"
          >
            <path
              d="M6 4 C 18 6, 30 14, 34 30"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <path
              d="M24 28 L34 32 L36 22"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </figure>
        <button
          type="button"
          onClick={handleOpen}
          className="gate-button font-display rounded-full border-4 border-white bg-accent px-10 py-3 text-lg font-extrabold text-white shadow-token"
        >
          Mở thiệp
        </button>
      </div>
    </div>
  );
}
