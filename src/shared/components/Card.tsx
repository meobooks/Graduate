import type { ReactNode } from 'react';
import { cx } from '../utils/cx.ts';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={cx(
        'rounded-token border-(length:--border-width) border-line bg-card p-card shadow-token',
        className,
      )}
    >
      {children}
    </section>
  );
}
