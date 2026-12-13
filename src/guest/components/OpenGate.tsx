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
