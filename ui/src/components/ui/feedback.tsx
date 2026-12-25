import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Query } from '../../nui/useNui';
import { Button } from './controls';

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid h-full min-h-40 place-content-center justify-items-center gap-2 p-6 text-center">
      <p className="font-medium text-soft">{title}</p>
      {children}
    </div>
  );
}

/** Shows the loading and error states of a query, and its data once it is there. */
export function Loaded<T>({ query, children }: { query: Query<T>; children: (data: T) => ReactNode }) {
  if (query.status === 'loading') {
    return (
      <div role="status" className="grid h-full min-h-40 place-items-center text-mute">
        <LoaderCircle className="h-5 w-5 animate-spin" aria-label="Loading" />
      </div>
    );
  }
  if (query.status === 'error') {
    return (
      <Empty title={query.error}>
        <Button icon={RefreshCw} onClick={query.refresh}>
          Try again
        </Button>
      </Empty>
    );
  }
  return <>{children(query.data)}</>;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-center gap-2 rounded-lg border border-accent-muted bg-accent-muted/20 px-3 py-2 text-accent-ink">
      <CircleAlert className="h-4 w-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
