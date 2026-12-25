import type { ReactNode } from 'react';
import { cx } from '../../lib';

/** Left of a detail page: who or what it is about, and what you can do with it. */
export function SideCard({ children }: { children: ReactNode }) {
  return <aside className="flex max-h-full w-72 shrink-0 flex-col gap-4 self-start overflow-y-auto rounded-xl border border-line bg-card p-4">{children}</aside>;
}

/** A titled box. Its content scrolls when the box is shorter. */
export function Panel({ title, side, className, children }: { title: string; /** Shown at the right of the title. */ side?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cx('flex min-h-0 flex-col rounded-xl border border-line bg-card', className)}>
      <header className="flex min-h-11 shrink-0 items-center justify-between gap-3 px-4">
        <h2 className="font-semibold">{title}</h2>
        {side}
      </header>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-3">{children}</div>
    </section>
  );
}
