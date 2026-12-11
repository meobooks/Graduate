import type { ReactNode } from 'react';
import { cx } from '../utils/cx.ts';

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-token border border-line bg-card p-5 shadow-token', className)}>
      {children}
    </section>
  );
}
