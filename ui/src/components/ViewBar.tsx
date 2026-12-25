import { ArrowLeft, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import { IconButton } from './ui/controls';

/** The title row of a list, with its search and filters on the right. */
export function ViewBar({ title, count, children }: { title: string; count?: number; children?: ReactNode }) {
  return (
    <div className="flex min-h-9 shrink-0 items-center justify-between gap-4">
      <h1 className="flex items-baseline gap-2 whitespace-nowrap text-[0.9375rem] font-semibold">
        {title}
        {count !== undefined && <span className="font-mono text-body font-normal text-mute">{count}</span>}
      </h1>
      <div className="flex w-full max-w-[36rem] items-center justify-end gap-2">{children}</div>
    </div>
  );
}

/** The row above a detail page: the way back to its list, or a note when there is none. */
export function DetailBar({ back, note, onRefresh }: { back?: { label: string; onClick: () => void }; note?: string; onRefresh: () => void }) {
  return (
    <div className="flex h-9 shrink-0 items-center justify-between">
      {back && (
        <button type="button" onClick={back.onClick} className="-ml-2 flex h-8 items-center gap-2 rounded-lg px-2 font-medium text-soft transition-colors hover:bg-raised hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {back.label}
        </button>
      )}
      <p className="text-soft">{note}</p>
      <IconButton icon={RefreshCw} label="Refresh" onClick={onRefresh} />
    </div>
  );
}
