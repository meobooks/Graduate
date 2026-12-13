const paths = {
  calendar: 'M3 10H21M8 3V7M16 3V7M9 15l2 2 4-4',
  clock: 'M12 7v5l3 2',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mail: 'M3 7l9 6 9-6',
  chat: 'M21 11.5a8.5 8.5 0 01-12.6 7.4L3 20l1.4-4.9A8.5 8.5 0 1121 11.5z',
  heart: 'M12 21s-8-5.2-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 10c0 5.8-8 11-8 11z',
} as const;

export type IconName = keyof typeof paths;

/** Decorative stroke icon. Put the meaning in nearby text, not in the icon. */
export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {name === 'calendar' && <rect x="3" y="5" width="18" height="16" rx="3" />}
      {name === 'clock' && <circle cx="12" cy="12" r="9" />}
      {name === 'pin' && <circle cx="12" cy="10" r="2.5" />}
      {name === 'mail' && <rect x="3" y="5" width="18" height="14" rx="2" />}
      <path d={paths[name]} />
    </svg>
  );
}

export function IconBadge({ name }: { name: IconName }) {
  return (
    <span className="mx-auto mb-1 flex size-11 items-center justify-center rounded-full bg-accent-soft text-accent">
      <Icon name={name} />
    </span>
  );
}
