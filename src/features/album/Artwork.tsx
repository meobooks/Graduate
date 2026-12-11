import type { ReactNode } from 'react';
import type { AlbumMedia } from './schema.ts';

// Placeholder artwork drawn with simple shapes. These are not photographs and not copyrighted
// characters. Colours come from the approved palette (no lavender).
const flowers: [number, number][] = [
  [30, 40],
  [68, 30],
  [52, 74],
  [22, 88],
  [80, 84],
];

const scenes: Record<AlbumMedia['motif'], { sky: string; shapes: ReactNode }> = {
  gate: {
    sky: '#fff6ec',
    shapes: (
      <>
        <rect x="18" y="52" width="8" height="48" fill="#77544a" />
        <rect x="74" y="52" width="8" height="48" fill="#77544a" />
        <path d="M14 56 Q50 22 86 56" fill="none" stroke="#99495f" strokeWidth="5" />
        <rect x="10" y="48" width="80" height="5" fill="#b87485" />
      </>
    ),
  },
  sakura: {
    sky: '#fde4eb',
    shapes: (
      <>
        {flowers.map(([x, y], index) => (
          <g key={index} fill="#f5bccb" stroke="#b87485" strokeWidth="0.8">
            <circle cx={x} cy={y - 5} r="6" />
            <circle cx={x + 5} cy={y} r="6" />
            <circle cx={x + 2} cy={y + 6} r="6" />
            <circle cx={x - 4} cy={y + 4} r="6" />
            <circle cx={x - 4} cy={y - 4} r="6" />
          </g>
        ))}
      </>
    ),
  },
  lantern: {
    sky: '#fff6ec',
    shapes: (
      <>
        {[28, 50, 72].map((x, index) => (
          <g key={x}>
            <line x1={x} y1="18" x2={x} y2="34" stroke="#77544a" strokeWidth="1" />
            <ellipse
              cx={x}
              cy={index === 1 ? 54 : 48}
              rx="9"
              ry="12"
              fill="#f5bccb"
              stroke="#99495f"
              strokeWidth="1.2"
            />
          </g>
        ))}
      </>
    ),
  },
  mountain: {
    sky: '#fde4eb',
    shapes: (
      <>
        <path d="M0 90 L30 50 L52 78 L70 56 L100 90 Z" fill="#f5bccb" />
        <path d="M0 100 L40 70 L62 92 L100 66 L100 110 L0 110 Z" fill="#b87485" />
        <circle cx="78" cy="28" r="8" fill="#fff6ec" />
      </>
    ),
  },
  cap: {
    sky: '#fff6ec',
    shapes: (
      <>
        <path d="M50 40 L84 52 L50 64 L16 52 Z" fill="#432c26" />
        <path d="M30 60 L30 76 Q50 86 70 76 L70 60 L50 68 Z" fill="#77544a" />
        <line x1="84" y1="52" x2="84" y2="76" stroke="#99495f" strokeWidth="2" />
        <circle cx="84" cy="78" r="3" fill="#99495f" />
      </>
    ),
  },
};

export function Artwork({ media }: { media: AlbumMedia }) {
  const scene = scenes[media.motif];
  return (
    <svg
      viewBox="0 0 100 125"
      aria-hidden="true"
      focusable="false"
      className="block h-full w-full"
      preserveAspectRatio="xMidYMid slice"
    >
      <rect width="100" height="125" fill={scene.sky} />
      {scene.shapes}
    </svg>
  );
}
