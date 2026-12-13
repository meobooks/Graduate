import type { CSSProperties } from 'react';
import type { Invitation } from '../../features/invitations/schema.ts';
import { Icon } from '../../shared/components/Icon.tsx';

const burst = (vars: Record<string, string>) => vars as CSSProperties;

export function Hero({ invitation }: { invitation: Invitation }) {
  return (
    <header className="relative -mx-page-x -mt-page-y overflow-hidden px-page-x pt-16 pb-10 text-center">
      <span
        aria-hidden="true"
        className="fx-burst -left-6 top-24"
        style={burst({ '--c': '#b87485', '--delay': '0s' })}
      />
      <span
        aria-hidden="true"
        className="fx-burst -right-8 top-40"
        style={burst({ '--c': '#e0952f', '--delay': '0.9s' })}
      />
      <h1 className="font-display relative text-4xl leading-tight font-extrabold tracking-wide text-accent uppercase">
        {invitation.title}
      </h1>
      {invitation.graduateName && (
        <>
          <p className="font-hand relative text-xl font-semibold text-[var(--color-dusty-rose)]">của</p>
          <div className="relative mt-1">
            <svg
              viewBox="0 0 390 66"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full"
            >
              <path
                d="M0 18 Q40 6 120 12 T260 8 T390 16 L384 52 Q300 64 200 54 T0 58 Z"
                fill="var(--color-blush-pink)"
              />
            </svg>
            <p className="font-display relative py-2 text-4xl font-extrabold text-accent">
              {invitation.graduateName}
            </p>
          </div>
        </>
      )}
      <figure className="relative mx-auto mt-6 w-[min(20.5rem,100%)] -rotate-[1.5deg] bg-card p-3.5 pb-0 shadow-token">
        <span
          aria-hidden="true"
          className="washi absolute -top-3 left-1/2 h-6 w-24 -translate-x-1/2 rotate-2"
        />
        <div className="flex aspect-square w-full items-center justify-center bg-accent-soft text-sm text-muted">
          Ảnh của bạn (mẫu)
        </div>
        <figcaption className="font-hand flex h-24 items-center justify-center gap-2 text-xl font-semibold text-accent">
          {invitation.quote}
          <Icon name="heart" size={22} />
        </figcaption>
        <span
          aria-hidden="true"
          className="washi absolute -right-3 bottom-2 h-7 w-20 -rotate-[35deg]"
        />
      </figure>
    </header>
  );
}
